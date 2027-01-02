import { z } from 'zod'

/** @riviere-role published-language-enumeration */
export const TICKET_STATES = ['open', 'closed'] as const

/** @riviere-role published-language-enumeration-type */
export type TicketState = (typeof TICKET_STATES)[number]

/** @riviere-role domain-error */
export class IssueTrackerUnavailableError extends Error {
  constructor(reason: string) {
    super(`Issue tracker is unavailable: ${reason}`)
    this.name = 'IssueTrackerUnavailableError'
  }
}

/** @riviere-role published-language-union */
export type IssueTrackerAvailability =
  | { readonly status: 'available' }
  | { readonly status: 'unavailable'; readonly reason: string }

/** @riviere-role published-language-schema */
export interface TrackedTicket {
  readonly number: number
  readonly title: string
  readonly state: TicketState
  readonly url: string
  readonly milestoneTitle?: string | undefined
  readonly labels: readonly string[]
  /** Who already works on the ticket. */
  readonly assignees: readonly string[]
  readonly updatedAt: string
}

const trackedTicketSchema = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  state: z.enum(TICKET_STATES),
  url: z.string().min(1),
  milestoneTitle: z.string().optional(),
  labels: z.array(z.string()),
  assignees: z.array(z.string()),
  updatedAt: z.string().min(1),
})

/** @riviere-role published-language-parser */
export function parseTrackedTicket(
  value: unknown,
):
  | { readonly success: true; readonly data: TrackedTicket }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = trackedTicketSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
