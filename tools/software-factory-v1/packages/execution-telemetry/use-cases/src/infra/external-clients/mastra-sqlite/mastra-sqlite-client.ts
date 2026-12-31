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
import { parseMastraWorkflowRuns, type MastraWorkflowRunRecord } from './mastra-workflow-run'

const SPAN_COLUMNS = `spanId, spanType, name, startedAt, endedAt, threadId, errorPreview`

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

const WORKFLOW_STEPS_SQL = `
  select ${SPAN_COLUMNS}
  from mastra_ai_spans
  where spanType = 'workflow_step' and runId = ?
  order by startedAt asc, spanId asc
`

const SPANS_IN_WINDOW_SQL = `
  select ${SPAN_COLUMNS}
  from mastra_ai_spans
  where spanType = ? and startedAt >= ? and startedAt <= ?
  order by startedAt asc, spanId asc
`

const AGENT_TOKENS_IN_WINDOW_SQL = `
  select
    agent.name as agentRunName,
    coalesce(
      sum(
        json_extract(model.attributes, '$.usage.inputTokens')
        + json_extract(model.attributes, '$.usage.outputTokens')
      ),
      0
    ) as tokensUsed
  from mastra_ai_spans agent
  join mastra_ai_spans model
    on model.traceId = agent.traceId and model.parentSpanId = agent.spanId
  where agent.spanType = 'agent_run'
    and model.spanType = 'model_generation'
    and agent.startedAt >= ? and agent.startedAt <= ?
  group by agent.name
`

const THREAD_IDS_IN_WINDOW_SQL = `
  select distinct threadId as threadId
  from mastra_ai_spans
  where threadId is not null and startedAt >= ? and startedAt <= ?
  order by threadId asc
`

const MESSAGES_FOR_THREADS_SQL = `
  select
    id as messageId,
    thread_id as threadId,
    role as role,
    type as contentType,
    content as content,
    createdAt as createdAt
  from mastra_messages
  where thread_id in (__THREADS__) and role in ('system', 'user', 'assistant', 'tool')
  order by createdAt asc, id asc
`

type QueryParameter = string | number

/**
 * @riviere-role external-client-service
 * @riviere-role-justification The Mastra SQLite file is the only execution telemetry store this app reads, so one read-only client owns every SQL statement against it.
 */
export class MastraSqliteClient {
  private database: DatabaseSync | null = null

  constructor(private readonly databasePath: string) {}

  listWorkflowRuns(workflowName: string): readonly MastraWorkflowRunRecord[] {
    const rows = this.query('read workflow runs', WORKFLOW_RUNS_SQL, [workflowName])
    return parseMastraWorkflowRuns(rows)
  }

  listWorkflowSteps(runId: string): readonly MastraSpanRecord[] {
    const rows = this.query('read workflow steps', WORKFLOW_STEPS_SQL, [runId])
    return parseMastraSpans(rows)
  }

  listSpansInWindow(
    spanType: MastraSpanType,
    window: MastraSpanWindow,
  ): readonly MastraSpanRecord[] {
    const rows = this.query(`read ${spanType} spans`, SPANS_IN_WINDOW_SQL, [
      spanType,
      window.from,
      window.to,
    ])
    return parseMastraSpans(rows)
  }

  listAgentTokensInWindow(window: MastraSpanWindow): readonly MastraAgentTokensRecord[] {
    const rows = this.query('read agent tokens', AGENT_TOKENS_IN_WINDOW_SQL, [
      window.from,
      window.to,
    ])
    return parseMastraAgentTokens(rows)
  }

  listThreadIdsInWindow(window: MastraSpanWindow): readonly string[] {
    const rows = this.query('read transcript thread ids', THREAD_IDS_IN_WINDOW_SQL, [
      window.from,
      window.to,
    ])
    return parseMastraThreadIds(rows)
  }

  listMessagesForThreads(threadIds: readonly string[]): readonly MastraMessageRecord[] {
    if (threadIds.length === 0) {
      return []
    }
    const placeholders = threadIds.map(() => '?').join(', ')
    const sql = MESSAGES_FOR_THREADS_SQL.replace('__THREADS__', placeholders)
    const rows = this.query('read transcript messages', sql, [...threadIds])
    return parseMastraMessages(rows)
  }

  close(): void {
    if (this.database === null) {
      return
    }
    this.database.close()
    this.database = null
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
      return database.prepare(sql).all(...parameters)
    } catch (error) {
      throw new MastraSqliteReadError(operation, String(error))
    }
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
