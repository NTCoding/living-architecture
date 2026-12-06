import { z } from 'zod'
import { CHANGE_REQUEST_STATES, REVIEW_DECISIONS, type ChangeRequest } from './change-request'
import { TICKET_STATES, type TrackedTicket } from './tracked-ticket'

/** @riviere-role published-language-enumeration */
export const DELIVERY_PLAN_PRESENCE = ['present', 'missing'] as const

/** @riviere-role published-language-enumeration-type */
export type DeliveryPlanPresence = (typeof DELIVERY_PLAN_PRESENCE)[number]

/** @riviere-role published-language-data-structure */
export interface MilestoneTicketItem {
  readonly code: string
  readonly title: string
  readonly ticketNumber?: number | undefined
  readonly ticket?: TrackedTicket | undefined
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role published-language-schema */
export interface MilestoneTicketGroup {
  readonly code: string
  readonly title: string
  readonly deliverables: readonly MilestoneTicketItem[]
  readonly mergedCount: number
  readonly totalCount: number
}

/** @riviere-role published-language-data-structure */
export interface DeliveryTicketDraft {
  readonly title: string
  readonly body: string
  readonly milestoneTitle: string
  readonly labels: readonly string[]
  readonly requestedAt: string
}

const milestoneTicketGroupSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  deliverables: z.array(
    z.object({
      code: z.string().min(1),
      title: z.string().min(1),
      ticketNumber: z.number().int().positive().optional(),
      ticket: z
        .object({
          number: z.number().int().positive(),
          title: z.string().min(1),
          state: z.enum(TICKET_STATES),
          url: z.string().min(1),
          milestoneTitle: z.string().optional(),
          labels: z.array(z.string()),
          updatedAt: z.string().min(1),
        })
        .optional(),
      changeRequests: z.array(
        z.object({
          number: z.number().int().positive(),
          title: z.string().min(1),
          state: z.enum(CHANGE_REQUEST_STATES),
          isDraft: z.boolean(),
          url: z.string().min(1),
          linkedTicketNumbers: z.array(z.number().int().positive()),
          reviewDecision: z.enum(REVIEW_DECISIONS).optional(),
          updatedAt: z.string().min(1),
        }),
      ),
    }),
  ),
  mergedCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
})

/** @riviere-role published-language-parser */
export function parseMilestoneTicketGroup(
  value: unknown,
):
  | { readonly success: true; readonly data: MilestoneTicketGroup }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = milestoneTicketGroupSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
