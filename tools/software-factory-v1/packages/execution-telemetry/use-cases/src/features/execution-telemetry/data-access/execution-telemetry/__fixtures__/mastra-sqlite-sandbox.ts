import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { MastraSqliteClient } from '../../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import { MastraSqliteTelemetryLoader } from '../mastra-sqlite-telemetry-loader'

const SCHEMA = `
  create table mastra_workflow_snapshot (
    workflow_name text,
    run_id text,
    resourceId text,
    snapshot text,
    createdAt text,
    updatedAt text
  );
  create table mastra_ai_spans (
    traceId text not null,
    spanId text not null,
    parentSpanId text,
    name text not null,
    spanType text not null,
    isEvent integer not null,
    startedAt text not null,
    endedAt text,
    runId text,
    threadId text,
    errorPreview text,
    attributes blob,
    input blob,
    output blob,
    createdAt text not null
  );
  create table mastra_messages (
    id text not null primary key,
    thread_id text not null,
    content text not null,
    role text not null,
    type text not null,
    createdAt text not null,
    resourceId text
  );
`

export interface SpanSeed {
  readonly spanId: string
  readonly parentSpanId?: string | null | undefined
  readonly attributes?: string | null | undefined
  readonly spanType: string
  readonly name: string
  readonly startedAt: string
  readonly endedAt?: string | null | undefined
  readonly runId?: string | null | undefined
  readonly threadId?: string | null | undefined
  readonly errorPreview?: string | null | undefined
}

export interface RunSeed {
  readonly runId: string
  readonly workflowName?: string | undefined
  readonly createdAt: string
  readonly updatedAt: string
}

export interface MessageSeed {
  readonly id: string
  readonly threadId: string
  readonly role: string
  readonly type: string
  readonly content: string
  readonly createdAt: string
}

const openSandboxes: SandboxDatabase[] = []

export class SandboxDatabase {
  readonly directory = mkdtempSync(path.join(tmpdir(), 'mastra-sqlite-'))
  readonly path = path.join(this.directory, 'mastra.db')
  private readonly client = new MastraSqliteClient(this.path)
  readonly loader = new MastraSqliteTelemetryLoader(this.client)

  constructor() {
    openSandboxes.push(this)
  }

  seed(
    runs: readonly RunSeed[],
    spans: readonly SpanSeed[],
    messages: readonly MessageSeed[],
  ): void {
    const database = new DatabaseSync(this.path)
    database.exec(SCHEMA)
    runs.forEach((run) => this.insertRun(database, run))
    spans.forEach((span) => this.insertSpan(database, span))
    messages.forEach((message) => this.insertMessage(database, message))
    database.close()
  }

  execute(sql: string): void {
    const database = new DatabaseSync(this.path)
    database.exec(sql)
    database.close()
  }

  remove(): void {
    this.client.close()
    rmSync(this.directory, { recursive: true, force: true })
  }

  private insertRun(database: DatabaseSync, run: RunSeed): void {
    database
      .prepare(
        'insert into mastra_workflow_snapshot (workflow_name, run_id, snapshot, createdAt, updatedAt) values (?, ?, ?, ?, ?)',
      )
      .run(
        run.workflowName ?? 'start-implementation',
        run.runId,
        '{}',
        run.createdAt,
        run.updatedAt,
      )
  }

  private insertSpan(database: DatabaseSync, span: SpanSeed): void {
    database
      .prepare(
        `insert into mastra_ai_spans
           (traceId, spanId, parentSpanId, name, spanType, isEvent, startedAt, endedAt, runId, threadId, errorPreview, attributes, createdAt)
         values ('trace', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, jsonb(?), ?)`,
      )
      .run(
        span.spanId,
        span.parentSpanId ?? null,
        span.name,
        span.spanType,
        span.startedAt,
        span.endedAt ?? null,
        span.runId ?? null,
        span.threadId ?? null,
        span.errorPreview ?? null,
        span.attributes ?? null,
        span.startedAt,
      )
  }

  private insertMessage(database: DatabaseSync, message: MessageSeed): void {
    database
      .prepare(
        'insert into mastra_messages (id, thread_id, content, role, type, createdAt) values (?, ?, ?, ?, ?, ?)',
      )
      .run(
        message.id,
        message.threadId,
        message.content,
        message.role,
        message.type,
        message.createdAt,
      )
  }
}

export function removeSandboxes(): void {
  const sandbox = openSandboxes.pop()
  if (sandbox === undefined) {
    return
  }
  sandbox.remove()
  removeSandboxes()
}

export function workflowRunSpan(
  runId: string,
  startedAt: string,
  endedAt: string | null,
): SpanSeed {
  return {
    spanId: `${runId}-run`,
    spanType: 'workflow_run',
    name: "workflow run: 'start-implementation'",
    startedAt,
    endedAt,
    runId,
  }
}

export function stepSpan(
  runId: string,
  spanId: string,
  workflowStep: string,
  startedAt: string,
  endedAt: string | null,
  errorPreview: string | null = null,
): SpanSeed {
  return {
    spanId,
    spanType: 'workflow_step',
    name: `workflow step: '${workflowStep}'`,
    startedAt,
    endedAt,
    runId,
    errorPreview,
  }
}

export function agentSpan(
  spanId: string,
  agent: string,
  startedAt: string,
  endedAt: string | null,
  threadId: string | null = null,
): SpanSeed {
  return {
    spanId,
    spanType: 'agent_run',
    name: `agent run: '${agent}'`,
    startedAt,
    endedAt,
    threadId,
  }
}

export function modelCallSpan(
  agentSpanId: string,
  startedAt: string,
  usage: { readonly inputTokens: number; readonly outputTokens: number } | undefined,
): SpanSeed {
  return {
    spanId: `${agentSpanId}-model`,
    parentSpanId: agentSpanId,
    spanType: 'model_generation',
    name: "llm: 'model'",
    startedAt,
    attributes: JSON.stringify({ usage }),
  }
}

export function toolCallSpan(
  spanId: string,
  tool: string,
  startedAt: string,
  endedAt: string | null,
): SpanSeed {
  return {
    spanId,
    spanType: 'tool_call',
    name: `tool: '${tool}'`,
    startedAt,
    endedAt,
  }
}
