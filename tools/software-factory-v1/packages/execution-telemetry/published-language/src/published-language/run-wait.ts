/** @riviere-role published-language-enumeration */
export const RUN_WAIT_KINDS = ['question', 'stopped', 'plan', 'responses'] as const

/** @riviere-role published-language-enumeration-type */
export type RunWaitKind = (typeof RUN_WAIT_KINDS)[number]

/** @riviere-role published-language-enumeration */
export const RUN_REPLY_KINDS = ['approve', 'change', 'answer', 'continue'] as const

/** @riviere-role published-language-enumeration-type */
export type RunReplyKind = (typeof RUN_REPLY_KINDS)[number]

/**
 * What a run needs from a person before it can carry on, and the replies that fit.
 * @riviere-role published-language-data-structure
 */
export interface RunWait {
  readonly kind: RunWaitKind
  /** The plan, the question, the reason or the proposed responses, as Markdown. */
  readonly text: string
  readonly replies: readonly RunReplyKind[]
  /** The number of the issue or the pull request that the reply goes to. */
  readonly number: number
  /** The run that waits. A ticket can have more than one. */
  readonly runId: string
  /** Changes whenever the run waits for something else. A stopped run has none. */
  readonly version?: string | undefined
}
