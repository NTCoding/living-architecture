/** @riviere-role published-language-enumeration */
export const REVIEWER_NAMES = ['arch', 'code-review', 'bugs', 'task-check', 'coderabbit'] as const

/** @riviere-role published-language-enumeration-type */
export type ReviewerName = (typeof REVIEWER_NAMES)[number]

/** @riviere-role published-language-enumeration */
export const REVIEWER_VERDICT_STATUSES = ['passed', 'findings', 'waiting', 'pending'] as const

/** @riviere-role published-language-enumeration-type */
export type ReviewerVerdictStatus = (typeof REVIEWER_VERDICT_STATUSES)[number]

/** @riviere-role published-language-data-structure */
export interface ReviewerVerdict {
  readonly reviewer: ReviewerName
  readonly status: ReviewerVerdictStatus
  readonly detail?: string | undefined
}
