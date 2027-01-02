import { z } from 'zod'

/** @riviere-role published-language-data-structure */
export interface ShippedEpicEntry {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly mergedTicketCount: number
  readonly totalTicketCount: number
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface ShippedArchive {
  readonly epics: readonly ShippedEpicEntry[]
  /** Why there is no connection to GitHub. The tickets and the pull requests are missing then. */
  readonly issueTrackerUnavailableReason?: string | undefined
}

const shippedArchiveSchema = z.object({
  issueTrackerUnavailableReason: z.string().min(1).optional(),
  epics: z.array(
    z.object({
      slug: z.string().min(1),
      code: z.string().min(1),
      title: z.string().min(1),
      summary: z.string(),
      mergedTicketCount: z.number().int().nonnegative(),
      totalTicketCount: z.number().int().nonnegative(),
      updatedAt: z.string().min(1),
    }),
  ),
})

/** @riviere-role published-language-parser */
export function parseShippedArchive(
  value: unknown,
):
  | { readonly success: true; readonly data: ShippedArchive }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = shippedArchiveSchema.safeParse(value)
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    }
  }
  return { success: true, data: parsed.data }
}
