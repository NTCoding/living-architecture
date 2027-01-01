import type { z } from 'zod'

/** @riviere-role external-client-model */
export type GitHubParseResult<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] }

/** @riviere-role external-client-service */
export function readWithSchema<T>(schema: z.ZodType<T>, value: unknown): GitHubParseResult<T> {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
