import { z } from 'zod'

/** @riviere-role published-language-data-structure */
export interface SpanAndTokenEntry {
  readonly spanId: string
  readonly name: string
  readonly durationSeconds: number
  readonly tokensUsed: number
  readonly detail: string
}

/** @riviere-role published-language-schema */
export interface RunSpansAndTokens {
  readonly runId: string
  readonly totalTokens: number
  readonly spans: readonly SpanAndTokenEntry[]
}

/** @riviere-role published-language-data-structure */
export interface ToolCallEntry {
  readonly index: number
  readonly toolName: string
  readonly durationMs: number
}

/** @riviere-role published-language-schema */
export interface RunToolCalls {
  readonly runId: string
  readonly totalCalls: number
  readonly calls: readonly ToolCallEntry[]
}

/** @riviere-role published-language-data-structure */
export interface TranscriptMessage {
  readonly agentId: string
  readonly role: 'system' | 'user' | 'assistant' | 'tool'
  readonly content: string
  readonly createdAt: string
}

/** @riviere-role published-language-schema */
export interface RunTranscripts {
  readonly runId: string
  readonly messages: readonly TranscriptMessage[]
}

const runSpansAndTokensSchema = z.object({
  runId: z.string().min(1),
  totalTokens: z.number().int().nonnegative(),
  spans: z.array(
    z.object({
      spanId: z.string().min(1),
      name: z.string().min(1),
      durationSeconds: z.number().nonnegative(),
      tokensUsed: z.number().int().nonnegative(),
      detail: z.string(),
    }),
  ),
})

const runToolCallsSchema = z.object({
  runId: z.string().min(1),
  totalCalls: z.number().int().nonnegative(),
  calls: z.array(
    z.object({
      index: z.number().int().positive(),
      toolName: z.string().min(1),
      durationMs: z.number().nonnegative(),
    }),
  ),
})

const runTranscriptsSchema = z.object({
  runId: z.string().min(1),
  messages: z.array(
    z.object({
      agentId: z.string().min(1),
      role: z.enum(['system', 'user', 'assistant', 'tool']),
      content: z.string(),
      createdAt: z.string().min(1),
    }),
  ),
})

function parseWithSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
):
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}

/** @riviere-role published-language-parser */
export function parseRunSpansAndTokens(
  value: unknown,
):
  | { readonly success: true; readonly data: RunSpansAndTokens }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(runSpansAndTokensSchema, value)
}

/** @riviere-role published-language-parser */
export function parseRunToolCalls(
  value: unknown,
):
  | { readonly success: true; readonly data: RunToolCalls }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(runToolCallsSchema, value)
}

/** @riviere-role published-language-parser */
export function parseRunTranscripts(
  value: unknown,
):
  | { readonly success: true; readonly data: RunTranscripts }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(runTranscriptsSchema, value)
}
