import { z } from 'zod'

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

/** @riviere-role published-language-parser */
export function parseRunTranscripts(
  value: unknown,
):
  | { readonly success: true; readonly data: RunTranscripts }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = runTranscriptsSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
