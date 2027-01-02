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

/** @riviere-role published-language-parser */
export function parseRunSpansAndTokens(
  value: unknown,
):
  | { readonly success: true; readonly data: RunSpansAndTokens }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = runSpansAndTokensSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
