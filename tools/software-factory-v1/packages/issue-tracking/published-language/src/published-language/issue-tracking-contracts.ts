import { z } from 'zod'

/** @riviere-role published-language-enumeration */
export const DELIVERY_PLAN_PRESENCE = ['present', 'missing'] as const

/** @riviere-role published-language-enumeration-type */
export type DeliveryPlanPresence = (typeof DELIVERY_PLAN_PRESENCE)[number]

/** @riviere-role published-language-enumeration */
export const TICKET_STATES = ['open', 'closed'] as const

/** @riviere-role published-language-enumeration-type */
export type TicketState = (typeof TICKET_STATES)[number]

/** @riviere-role published-language-enumeration */
export const CHANGE_REQUEST_STATES = ['open', 'merged', 'closed'] as const

/** @riviere-role published-language-enumeration-type */
export type ChangeRequestState = (typeof CHANGE_REQUEST_STATES)[number]

/** @riviere-role published-language-enumeration */
export const REVIEW_DECISIONS = ['approved', 'changes-requested', 'review-required'] as const

/** @riviere-role published-language-enumeration-type */
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number]

/** @riviere-role domain-error */
export class IssueTrackerUnavailableError extends Error {
  constructor(reason: string) {
    super(`Issue tracker is unavailable: ${reason}`)
    this.name = 'IssueTrackerUnavailableError'
  }
}

const trackedTicketSchema = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  state: z.enum(TICKET_STATES),
  url: z.string().min(1),
  milestoneTitle: z.string().optional(),
  labels: z.array(z.string()),
  updatedAt: z.string().min(1),
})

const changeRequestSchema = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  state: z.enum(CHANGE_REQUEST_STATES),
  isDraft: z.boolean(),
  url: z.string().min(1),
  linkedTicketNumbers: z.array(z.number().int().positive()),
  reviewDecision: z.enum(REVIEW_DECISIONS).optional(),
  updatedAt: z.string().min(1),
})

const milestoneTicketItemSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  ticketNumber: z.number().int().positive().optional(),
  ticket: trackedTicketSchema.optional(),
  changeRequests: z.array(changeRequestSchema),
})

const milestoneTicketGroupSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  deliverables: z.array(milestoneTicketItemSchema),
  mergedCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
})

/** @riviere-role published-language-schema */
export interface TrackedTicket {
  readonly number: number
  readonly title: string
  readonly state: TicketState
  readonly url: string
  readonly milestoneTitle?: string | undefined
  readonly labels: readonly string[]
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface ChangeRequest {
  readonly number: number
  readonly title: string
  readonly state: ChangeRequestState
  readonly isDraft: boolean
  readonly url: string
  readonly linkedTicketNumbers: readonly number[]
  readonly reviewDecision?: ReviewDecision | undefined
  readonly updatedAt: string
}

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

/** @riviere-role published-language-union */
export type IssueTrackerAvailability =
  | { readonly status: 'available' }
  | { readonly status: 'unavailable'; readonly reason: string }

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
export function parseTrackedTicket(
  value: unknown,
):
  | { readonly success: true; readonly data: TrackedTicket }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(trackedTicketSchema, value)
}

/** @riviere-role published-language-parser */
export function parseChangeRequest(
  value: unknown,
):
  | { readonly success: true; readonly data: ChangeRequest }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(changeRequestSchema, value)
}

/** @riviere-role published-language-parser */
export function parseMilestoneTicketGroup(
  value: unknown,
):
  | { readonly success: true; readonly data: MilestoneTicketGroup }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(milestoneTicketGroupSchema, value)
}
