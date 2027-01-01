import { z } from 'zod'

/**
 * The models that the factory has a key for. Each one is a provider and its model, such as
 * "anthropic/claude-sonnet-4-6".
 * @riviere-role published-language-schema
 */
export interface UsableModels {
  readonly models: readonly string[]
}

const usableModelsSchema = z.object({ models: z.array(z.string().min(1)) })

/** @riviere-role published-language-parser */
export function parseUsableModels(
  value: unknown,
):
  | { readonly success: true; readonly data: UsableModels }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = usableModelsSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
