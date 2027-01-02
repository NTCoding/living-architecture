import { z } from 'zod'

/** @riviere-role published-language-data-structure */
export interface ToolCallEntry {
  readonly index: number
  readonly toolName: string
  /** Undefined while the agent still uses the tool. */
  readonly durationMs?: number | undefined
  readonly startedAt: string
  /** The command, the file or the words that the tool got, when it got any. */
  readonly subject?: string | undefined
}

/** @riviere-role published-language-schema */
export interface RunToolCalls {
  readonly runId: string
  readonly totalCalls: number
  readonly calls: readonly ToolCallEntry[]
}

const runToolCallsSchema = z.object({
  runId: z.string().min(1),
  totalCalls: z.number().int().nonnegative(),
  calls: z.array(
    z.object({
      index: z.number().int().positive(),
      toolName: z.string().min(1),
      durationMs: z.number().nonnegative().optional(),
      startedAt: z.string().min(1),
      subject: z.string().optional(),
    }),
  ),
})

/** @riviere-role published-language-parser */
export function parseRunToolCalls(
  value: unknown,
):
  | { readonly success: true; readonly data: RunToolCalls }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = runToolCallsSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
