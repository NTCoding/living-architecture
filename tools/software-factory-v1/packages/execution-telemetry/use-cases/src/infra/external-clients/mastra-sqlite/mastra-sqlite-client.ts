import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { parseMastraMessages, type MastraMessageRecord } from './mastra-message'
import {
  parseMastraAgentTokens,
  parseMastraSpans,
  parseMastraThreadIds,
  type MastraAgentTokensRecord,
  type MastraSpanRecord,
  type MastraSpanType,
  type MastraSpanWindow,
} from './mastra-span'
import { MastraSqliteReadError } from './mastra-sqlite-read-error'
import {
  parseMastraOutputFields,
  parseMastraStepOutputs,
  parseMastraWorkflowRuns,
  parseMastraWorkflowRunStates,
  type MastraStepOutputRecord,
  type MastraWorkflowRunRecord,
  type MastraWorkflowRunState,
} from './mastra-workflow-run'

const TABLES = ['mastra_workflow_snapshot', 'mastra_ai_spans', 'mastra_messages'] as const

const PRESENT_TABLES_SQL = `
  select name
  from sqlite_master
  where type = 'table' and name in (select value from json_each(?))
`

/** The input of a step or an agent can be very long, and nobody needs it. */
const SPAN_COLUMNS = `
    spanId, spanType, name, startedAt, endedAt, threadId,
    case when spanType = 'tool_call' then json(input) end as input`

const WORKFLOW_RUNS_SQL = `
  with run_ends as materialized (
    select runId, max(endedAt) as endedAt
    from mastra_ai_spans
    where spanType = 'workflow_run'
    group by runId
  )
  select
    snapshot.run_id as runId,
    snapshot.workflow_name as workflowName,
    snapshot.createdAt as startedAt,
    snapshot.updatedAt as updatedAt,
    run_ends.endedAt as endedAt
  from mastra_workflow_snapshot snapshot
  left join run_ends on run_ends.runId = snapshot.run_id
  where snapshot.workflow_name = ?
  order by snapshot.createdAt desc
`

const WORKFLOW_RUN_STATE_SQL = `
  select
    coalesce(json_extract(snapshot.snapshot, '$.status'), 'pending') as status,
    json_extract(snapshot.snapshot, '$.error.message') as errorMessage,
    json_extract(snapshot.snapshot, '$.context.input') as input,
    (
      select json_extract(step.value, '$.suspendPayload')
      from json_each(snapshot.snapshot, '$.context') step
      where json_extract(step.value, '$.status') = 'suspended'
      limit 1
    ) as suspendPayload,
    (
      select json_object(
        'suspendPayload', step.value -> '$.suspendPayload',
        'resumePayload', step.value -> '$.resumePayload',
        'resumedAt', json_extract(step.value, '$.resumedAt')
      )
      from json_each(snapshot.snapshot, '$.context') step
      where json_extract(step.value, '$.status') = 'running'
        and json_type(step.value, '$.suspendPayload') = 'object'
        and json_type(step.value, '$.resumePayload') = 'object'
      limit 1
    ) as resumed
  from mastra_workflow_snapshot snapshot
  where snapshot.workflow_name = ? and snapshot.run_id = ?
`

/** The snapshot gets the outputs of parallel steps once all of them ended. A span has its own. */
const STEP_OUTPUTS_SQL = `
  with step_spans as materialized (
    select name, startedAt, json(output) as output
    from mastra_ai_spans
    where spanType = 'workflow_step' and runId = ?
  )
  select
    step.key as stepName,
    coalesce(
      step.value -> '$.output',
      (
        select step_spans.output
        from step_spans
        where step_spans.name = 'workflow step: ''' || step.key || ''''
        order by step_spans.startedAt desc
        limit 1
      )
    ) as output
  from mastra_workflow_snapshot snapshot, json_each(snapshot.snapshot, '$.context') step
  where snapshot.workflow_name = ?
    and snapshot.run_id = ?
    and step.key in (select value from json_each(?))
`

const NEWEST_OUTPUT_FIELD_SQL = `
  select step.value -> '$.output' -> ? as field
  from mastra_workflow_snapshot snapshot, json_each(snapshot.snapshot, '$.context') step
  where snapshot.workflow_name = ?
    and snapshot.run_id = ?
    and json_type(step.value, '$.output') = 'object'
    and step.value -> '$.output' -> ? is not null
  order by json_extract(step.value, '$.endedAt') desc
  limit 1
`

const SPANS_OF_RUN_SQL = `
  select ${SPAN_COLUMNS}
  from mastra_ai_spans
  where spanType = ? and runId = ?
  order by startedAt asc, spanId asc
`

const SPANS_IN_WINDOW_SQL = `
  select ${SPAN_COLUMNS}
  from mastra_ai_spans
  where spanType = ? and startedAt >= ? and startedAt <= ?
    and exists (select 1 from json_each(?) prefix where threadId glob prefix.value || '*')
  order by startedAt asc, spanId asc
`

const NEWEST_SPAN_IN_WINDOW_SQL = `
  select ${SPAN_COLUMNS}
  from mastra_ai_spans
  where spanType = ? and startedAt >= ? and startedAt <= ?
    and exists (select 1 from json_each(?) prefix where threadId glob prefix.value || '*')
  order by startedAt desc, spanId desc
  limit 1
`

/** Mastra writes the usage of a whole generation at its end. Until then only its steps have theirs. */
const AGENT_TOKENS_IN_WINDOW_SQL = `
  select
    agent.name as agentRunName,
    coalesce(
      sum(
        coalesce(
          json_extract(model.attributes, '$.usage.inputTokens')
          + json_extract(model.attributes, '$.usage.outputTokens'),
          (
            select sum(
              json_extract(step.attributes, '$.usage.inputTokens')
              + json_extract(step.attributes, '$.usage.outputTokens')
            )
            from mastra_ai_spans step
            where step.traceId = model.traceId
              and step.parentSpanId = model.spanId
              and step.spanType = 'model_step'
          )
        )
      ),
      0
    ) as tokensUsed
  from mastra_ai_spans agent
  join mastra_ai_spans model
    on model.traceId = agent.traceId and model.parentSpanId = agent.spanId
  where agent.spanType = 'agent_run'
    and model.spanType = 'model_generation'
    and agent.startedAt >= ? and agent.startedAt <= ?
    and exists (select 1 from json_each(?) prefix where agent.threadId glob prefix.value || '*')
  group by agent.name
`

const THREAD_IDS_IN_WINDOW_SQL = `
  select distinct threadId as threadId
  from mastra_ai_spans
  where startedAt >= ? and startedAt <= ?
    and exists (select 1 from json_each(?) prefix where threadId glob prefix.value || '*')
  order by threadId asc
`

const THREAD_MESSAGES_IN_WINDOW_SQL = `
  select
    id as messageId,
    thread_id as threadId,
    role as role,
    type as contentType,
    content as content,
    createdAt as createdAt
  from mastra_messages
  where thread_id in (select value from json_each(?))
    and createdAt >= ? and createdAt <= ?
    and role in ('system', 'user', 'assistant', 'tool')
  order by createdAt asc, id asc
`

type QueryParameter = string | number

type MastraWorkflowRunKey = Pick<MastraWorkflowRunRecord, 'workflowName' | 'runId'>

/**
 * @riviere-role external-client-service
 * @riviere-role-justification The Mastra SQLite file is the only execution telemetry store this app reads, so one read-only client owns every SQL statement against it.
 */
export class MastraSqliteClient {
  private database: DatabaseSync | null = null
  private hasEveryTable = false

  constructor(private readonly databasePath: string) {}

  listWorkflowRuns(workflowName: string): readonly MastraWorkflowRunRecord[] {
    const rows = this.query('read workflow runs', WORKFLOW_RUNS_SQL, [workflowName])
    return parseMastraWorkflowRuns(rows)
  }

  readWorkflowRunState(run: MastraWorkflowRunKey): MastraWorkflowRunState {
    const operation = 'read the state of a workflow run'
    const rows = this.query(operation, WORKFLOW_RUN_STATE_SQL, [run.workflowName, run.runId])
    const [state] = parseMastraWorkflowRunStates(rows)
    if (state === undefined) {
      throw new MastraSqliteReadError(operation, `The run ${run.runId} is not in the database.`)
    }
    return state
  }

  /** The given steps of a run that already started. */
  listStepOutputs(
    run: MastraWorkflowRunKey,
    stepNames: readonly string[],
  ): readonly MastraStepOutputRecord[] {
    const rows = this.query('read the steps of a run', STEP_OUTPUTS_SQL, [
      run.runId,
      run.workflowName,
      run.runId,
      JSON.stringify(stepNames),
    ])
    return parseMastraStepOutputs(rows)
  }

  /** A field of what the newest step with that field handed over, or null when no step has it. */
  readNewestOutputField(run: MastraWorkflowRunKey, field: string): unknown {
    const rows = this.query('read the newest output of a run', NEWEST_OUTPUT_FIELD_SQL, [
      field,
      run.workflowName,
      run.runId,
      field,
    ])
    const [value] = parseMastraOutputFields(rows)
    return value ?? null
  }

  listSpansOfRun(
    spanType: Extract<MastraSpanType, 'workflow_run' | 'workflow_step'>,
    runId: string,
  ): readonly MastraSpanRecord[] {
    const rows = this.query(`read the ${spanType} spans of a run`, SPANS_OF_RUN_SQL, [
      spanType,
      runId,
    ])
    return parseMastraSpans(rows)
  }

  listSpansInWindow(
    spanType: MastraSpanType,
    window: MastraSpanWindow,
  ): readonly MastraSpanRecord[] {
    const rows = this.query(`read ${spanType} spans`, SPANS_IN_WINDOW_SQL, [
      spanType,
      ...parametersOf(window),
    ])
    return parseMastraSpans(rows)
  }

  readNewestSpanInWindow(
    spanType: MastraSpanType,
    window: MastraSpanWindow,
  ): MastraSpanRecord | undefined {
    const rows = this.query(`read the newest ${spanType} span`, NEWEST_SPAN_IN_WINDOW_SQL, [
      spanType,
      ...parametersOf(window),
    ])
    return parseMastraSpans(rows)[0]
  }

  listAgentTokensInWindow(window: MastraSpanWindow): readonly MastraAgentTokensRecord[] {
    const rows = this.query('read agent tokens', AGENT_TOKENS_IN_WINDOW_SQL, parametersOf(window))
    return parseMastraAgentTokens(rows)
  }

  /** An agent uses its thread again in a later run, so a thread can have older and newer messages. */
  listMessagesInWindow(window: MastraSpanWindow): readonly MastraMessageRecord[] {
    const threads = this.query(
      'read transcript thread ids',
      THREAD_IDS_IN_WINDOW_SQL,
      parametersOf(window),
    )
    const rows = this.query('read transcript messages', THREAD_MESSAGES_IN_WINDOW_SQL, [
      JSON.stringify(parseMastraThreadIds(threads)),
      window.from,
      window.to,
    ])
    return parseMastraMessages(rows)
  }

  close(): void {
    if (this.database === null) {
      return
    }
    this.database.close()
    this.database = null
    this.hasEveryTable = false
  }

  private query(
    operation: string,
    sql: string,
    parameters: readonly QueryParameter[],
  ): readonly unknown[] {
    const database = this.openDatabase()
    if (database === null) {
      return []
    }
    try {
      return this.isReady(database) ? database.prepare(sql).all(...parameters) : []
    } catch (error) {
      throw new MastraSqliteReadError(operation, String(error))
    }
  }

  /** Mastra creates its tables one by one during the very first run, which has nothing to read yet. */
  private isReady(database: DatabaseSync): boolean {
    if (!this.hasEveryTable) {
      const present = database.prepare(PRESENT_TABLES_SQL).all(JSON.stringify(TABLES))
      this.hasEveryTable = present.length === TABLES.length
    }
    return this.hasEveryTable
  }

  private openDatabase(): DatabaseSync | null {
    if (this.database !== null) {
      return this.database
    }
    if (!existsSync(this.databasePath)) {
      return null
    }
    try {
      this.database = new DatabaseSync(this.databasePath, { readOnly: true })
      return this.database
    } catch (error) {
      throw new MastraSqliteReadError('open the database', String(error))
    }
  }
}

function parametersOf({ from, to, threadPrefixes }: MastraSpanWindow): readonly QueryParameter[] {
  return [from, to, JSON.stringify(threadPrefixes)]
}
