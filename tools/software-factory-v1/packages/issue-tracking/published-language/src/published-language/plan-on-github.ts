import { z } from 'zod'

/**
 * Where GitHub has an epic's planning documents. The agents that build a ticket read them on the
 * main branch.
 * @riviere-role published-language-schema
 */
export type PlanOnGitHub =
  | { readonly status: 'missing' }
  /** The main branch has an older version. */
  | { readonly status: 'outdated' }
  | {
      readonly status: 'in-pull-request'
      readonly pullRequest: { readonly number: number; readonly url: string }
      /** Whether a document changed after it went to the pull request. */
      readonly hasNewerChanges: boolean
    }
  | { readonly status: 'on-main' }

const planOnGitHubSchema: z.ZodType<PlanOnGitHub> = z.discriminatedUnion('status', [
  z.object({ status: z.literal('missing') }),
  z.object({ status: z.literal('outdated') }),
  z.object({
    status: z.literal('in-pull-request'),
    pullRequest: z.object({ number: z.number().int().positive(), url: z.string().min(1) }),
    hasNewerChanges: z.boolean(),
  }),
  z.object({ status: z.literal('on-main') }),
])

/** @riviere-role published-language-parser */
export function parsePlanOnGitHub(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanOnGitHub }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = planOnGitHubSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
