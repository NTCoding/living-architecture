/**
 * Whether the person still has to approve the plan before the agents write code.
 * @riviere-role published-language-enumeration
 */
export const PLAN_APPROVALS = ['needed', 'given'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanApproval = (typeof PLAN_APPROVALS)[number]

/** @riviere-role published-language-enumeration */
export const RUN_WAIT_KINDS = ['question', 'stopped', 'plan', 'responses'] as const

/** @riviere-role published-language-enumeration-type */
export type RunWaitKind = (typeof RUN_WAIT_KINDS)[number]

/** @riviere-role published-language-enumeration */
export const RUN_REPLY_KINDS = ['approve', 'answer', 'continue', 'skip'] as const

/** @riviere-role published-language-enumeration-type */
export type RunReplyKind = (typeof RUN_REPLY_KINDS)[number]

/**
 * That a run needs a person before it can carry on, and the replies that fit. The unresolved
 * conversations of the run contain what it needs.
 * @riviere-role published-language-data-structure
 */
export interface RunWait {
  readonly kind: RunWaitKind
  readonly replies: readonly RunReplyKind[]
  /** The number of the issue or the pull request that the reply goes to. */
  readonly number: number
  /** The run that waits. A ticket can have more than one. */
  readonly runId: string
  /** Changes whenever the run waits for something else. A stopped run has none. */
  readonly version?: string | undefined
}
