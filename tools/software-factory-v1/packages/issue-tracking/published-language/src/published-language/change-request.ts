import { z } from 'zod'

/** @riviere-role published-language-enumeration */
export const CHANGE_REQUEST_STATES = ['open', 'merged', 'closed'] as const

/** @riviere-role published-language-enumeration-type */
export type ChangeRequestState = (typeof CHANGE_REQUEST_STATES)[number]

/** @riviere-role published-language-enumeration */
export const REVIEW_DECISIONS = ['approved', 'changes-requested', 'review-required'] as const

/** @riviere-role published-language-enumeration-type */
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number]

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

/** @riviere-role published-language-parser */
export function parseChangeRequest(
  value: unknown,
):
  | { readonly success: true; readonly data: ChangeRequest }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = changeRequestSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
