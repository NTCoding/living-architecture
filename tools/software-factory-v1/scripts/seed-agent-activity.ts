import type { DatabaseSync } from 'node:sqlite'
import {
  RunId,
  type RunSpansAndTokens,
  type RunToolCalls,
  type RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

const INSERT_SPAN = `
  insert into mastra_ai_spans
    (traceId, spanId, parentSpanId, name, spanType, isEvent, startedAt, endedAt, threadId, attributes, input, createdAt)
  values (?, ?, ?, ?, ?, 0, ?, ?, ?, jsonb(?), jsonb(?), ?)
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
  /** How much later the run happens in the sandbox than in the example. */
  readonly shiftMilliseconds: number
  /** An agent that works is still busy with the last tool that it called. */
  readonly isWorking: boolean
  readonly spansAndTokens: RunSpansAndTokens
  readonly toolCalls: RunToolCalls
  readonly transcripts: RunTranscripts
}

interface SeededSpan {
  readonly spanId: string
  readonly parentSpanId?: string
  readonly name: string
  readonly spanType: 'agent_run' | 'model_generation' | 'tool_call' | 'memory_operation'
  readonly startedAt: Date
  readonly endedAt: Date | null
  readonly threadId?: string
  readonly attributes?: string
  readonly input?: string
}

/** @riviere-role main */
export function shifted(timestamp: string, milliseconds: number): Date {
  return new Date(Date.parse(timestamp) + milliseconds)
}

/** One agent works after the other. */
function agentSpansOf(activity: AgentActivity): readonly SeededSpan[] {
  const { spans } = activity.spansAndTokens
  const threadOf = threadsOf(activity)
  return spans.flatMap((span, index): readonly SeededSpan[] => {
    const earlierSeconds = spans
      .slice(0, index)
      .reduce((total, earlier) => total + earlier.durationSeconds, 0)
    const startedAt = new Date(activity.startedAt.getTime() + earlierSeconds * 1000)
    const endedAt = new Date(startedAt.getTime() + span.durationSeconds * 1000)
    return [
      {
        spanId: span.spanId,
        name: `agent run: '${span.name}'`,
        spanType: 'agent_run',
        startedAt,
        endedAt,
        threadId: threadOf(span.name),
      },
      {
        spanId: `${span.spanId}-model`,
        parentSpanId: span.spanId,
        name: "llm: 'demo'",
        spanType: 'model_generation',
        startedAt,
        endedAt,
        attributes: JSON.stringify({ usage: { inputTokens: span.tokensUsed, outputTokens: 0 } }),
      },
    ]
  })
}

function toolSpansOf(activity: AgentActivity): readonly SeededSpan[] {
  const { calls } = activity.toolCalls
  return calls.map((call, index): SeededSpan => {
    const startedAt = shifted(call.startedAt, activity.shiftMilliseconds)
    const isOpen = activity.isWorking && index === calls.length - 1
    return {
      spanId: `tool-${activity.runId}-${String(call.index).padStart(3, '0')}`,
      name: `tool: '${call.toolName}'`,
      spanType: 'tool_call',
      startedAt,
      endedAt: isOpen
        ? null
        : shifted(call.startedAt, activity.shiftMilliseconds + (call.durationMs ?? 0)),
      threadId: threadsOf(activity)('implementer'),
      ...(call.subject === undefined
        ? {}
        : {
            input: JSON.stringify(
              call.toolName === 'execute_command'
                ? { command: call.subject }
                : { path: call.subject },
            ),
          }),
    }
  })
}

function spansOf(activity: AgentActivity): readonly SeededSpan[] {
  return [
    ...agentSpansOf(activity),
    ...toolSpansOf(activity),
    ...activity.transcripts.messages.map((message, index): SeededSpan => {
      const at = shifted(message.createdAt, activity.shiftMilliseconds)
      return {
        spanId: `memory-${activity.runId}-${String(index)}`,
        name: 'memory',
        spanType: 'memory_operation',
        startedAt: at,
        endedAt: at,
        threadId: threadsOf(activity)(message.agentId),
      }
    }),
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
        span.startedAt.toISOString(),
        span.endedAt?.toISOString() ?? null,
        span.threadId ?? null,
        span.attributes ?? null,
        span.input ?? null,
        span.startedAt.toISOString(),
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
        shifted(message.createdAt, activity.shiftMilliseconds).toISOString(),
      )
  })
}
