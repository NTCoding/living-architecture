import { z } from 'zod'
import { parseMastraJson, parseMastraRows } from './mastra-rows'

const MASTRA_SPAN_TYPES = ['workflow_run', 'workflow_step', 'agent_run', 'tool_call'] as const

const SPAN_LABEL_PATTERN = /^[^:]+: '(?<label>[^']+)'$/

/** @riviere-role external-client-model */
export type MastraSpanType = (typeof MASTRA_SPAN_TYPES)[number]

/** @riviere-role external-client-model */
export interface MastraSpanRecord {
  readonly spanId: string
  readonly spanType: MastraSpanType
  readonly name: string
  readonly startedAt: string
  readonly endedAt: string | null
  readonly threadId: string | null
  /** What a tool got, or null for a span of another type. */
  readonly input: unknown
}

/** @riviere-role external-client-model */
export interface MastraSpanWindow {
  readonly from: string
  readonly to: string
  /** Every agent works in a thread. Runs of other threads can happen at the same time. */
  readonly threadPrefixes: readonly string[]
}

/** @riviere-role external-client-model */
export interface MastraAgentTokensRecord {
  readonly agentRunName: string
  readonly tokensUsed: number
}

const spanRowSchema = z.object({
  spanId: z.string().min(1),
  spanType: z.enum(MASTRA_SPAN_TYPES),
  name: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().min(1).nullable(),
  threadId: z.string().min(1).nullable(),
  input: z.string().nullable().transform(parseMastraJson),
})

const agentTokensRowSchema = z.object({
  agentRunName: z.string().min(1),
  tokensUsed: z.number().int().nonnegative(),
})

const threadIdRowSchema = z.object({
  threadId: z.string().min(1),
})

/** @riviere-role external-client-service */
export function parseMastraSpans(rows: readonly unknown[]): readonly MastraSpanRecord[] {
  return parseMastraRows(spanRowSchema, 'mastra_ai_spans', rows)
}

/** @riviere-role external-client-service */
export function parseMastraAgentTokens(
  rows: readonly unknown[],
): readonly MastraAgentTokensRecord[] {
  return parseMastraRows(agentTokensRowSchema, 'mastra_ai_spans agent tokens', rows)
}

/** @riviere-role external-client-service */
export function parseMastraThreadIds(rows: readonly unknown[]): readonly string[] {
  return parseMastraRows(threadIdRowSchema, 'mastra_ai_spans thread ids', rows).map(
    (row) => row.threadId,
  )
}

/** @riviere-role external-client-service */
export function parseMastraSpanLabel(spanName: string): string {
  const label = SPAN_LABEL_PATTERN.exec(spanName)?.groups?.['label']
  if (label === undefined) {
    return spanName
  }
  return label
}
