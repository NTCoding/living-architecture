import type { DatabaseSync } from 'node:sqlite'
import {
  RunId,
  type RunSpansAndTokens,
  type RunToolCalls,
  type RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

const INSERT_SPAN = `
  insert into mastra_ai_spans
    (traceId, spanId, parentSpanId, name, spanType, isEvent, startedAt, endedAt, threadId, attributes, createdAt)
  values (?, ?, ?, ?, ?, 0, ?, ?, ?, jsonb(?), ?)
`

const INSERT_MESSAGE = `
  insert into mastra_messages (id, thread_id, content, role, type, createdAt)
  values (?, ?, ?, ?, 'text', ?)
`

/**
 * What the agents of one run did: how long each worked and the tokens it used, the tools they called
 * and what they said.
 * @riviere-role main
 */
export interface AgentActivity {
  readonly runId: string
  readonly startedAt: Date
  readonly spansAndTokens: RunSpansAndTokens
  readonly toolCalls: RunToolCalls
  readonly transcripts: RunTranscripts
}

interface SeededSpan {
  readonly spanId: string
  readonly parentSpanId?: string
  readonly name: string
  readonly spanType: 'agent_run' | 'model_generation' | 'tool_call' | 'memory_operation'
  readonly durationMs: number
  readonly threadId?: string
  readonly attributes?: string
}

function spansOf(activity: AgentActivity): readonly SeededSpan[] {
  const threadOf = threadsOf(activity)
  return [
    ...activity.spansAndTokens.spans.flatMap((span): readonly SeededSpan[] => [
      {
        spanId: span.spanId,
        name: `agent run: '${span.name}'`,
        spanType: 'agent_run',
        durationMs: span.durationSeconds * 1000,
        threadId: threadOf(span.name),
      },
      {
        spanId: `${span.spanId}-model`,
        parentSpanId: span.spanId,
        name: "llm: 'demo'",
        spanType: 'model_generation',
        durationMs: span.durationSeconds * 1000,
        attributes: JSON.stringify({ usage: { inputTokens: span.tokensUsed, outputTokens: 0 } }),
      },
    ]),
    ...activity.toolCalls.calls.map(
      (call): SeededSpan => ({
        spanId: `tool-${activity.runId}-${String(call.index)}`,
        name: `tool: '${call.toolName}'`,
        spanType: 'tool_call',
        durationMs: call.durationMs,
        threadId: threadOf('implementer'),
      }),
    ),
    ...activity.transcripts.messages.map(
      (message, index): SeededSpan => ({
        spanId: `memory-${activity.runId}-${String(index)}`,
        name: 'memory',
        spanType: 'memory_operation',
        durationMs: 0,
        threadId: threadOf(message.agentId),
      }),
    ),
  ]
}

/** An agent keeps one thread for all the runs on an issue. */
function threadsOf({ runId }: AgentActivity): (agent: string) => string {
  return (agent) => `issue-${String(RunId.parse(runId).issueNumber())}-${agent}`
}

/**
 * Writes the activity of one run the way Mastra records it. A model call sits under the agent run that
 * made it and holds the tokens, so the page reads the sandbox exactly as it reads a real database.
 * @riviere-role main
 */
export function seedAgentActivity(database: DatabaseSync, activity: AgentActivity): void {
  const startedAt = activity.startedAt.toISOString()
  const threadOf = threadsOf(activity)
  spansOf(activity).forEach((span) => {
    database
      .prepare(INSERT_SPAN)
      .run(
        `trace-${activity.runId}`,
        span.spanId,
        span.parentSpanId ?? null,
        span.name,
        span.spanType,
        startedAt,
        new Date(activity.startedAt.getTime() + span.durationMs).toISOString(),
        span.threadId ?? null,
        span.attributes ?? null,
        startedAt,
      )
  })
  activity.transcripts.messages.forEach((message, index) => {
    database
      .prepare(INSERT_MESSAGE)
      .run(
        `message-${activity.runId}-${String(index)}`,
        threadOf(message.agentId),
        message.content,
        message.role,
        startedAt,
      )
  })
}
