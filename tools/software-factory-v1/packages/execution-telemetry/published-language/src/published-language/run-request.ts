import type { RunSettings } from './run-settings'
import type { RunWait } from './run-wait'

/** @riviere-role published-language-enumeration */
export const RUN_WORKS = ['build-issue', 'review-pull-request', 'address-feedback'] as const

/** @riviere-role published-language-enumeration-type */
export type RunWork = (typeof RUN_WORKS)[number]

/**
 * A run that a person wants to start.
 * @riviere-role published-language-data-structure
 */
export interface RunRequest {
  readonly work: RunWork
  /** The number of the issue to build or of the pull request to work on. */
  readonly number: number
  readonly settings: RunSettings
  /** Whether the run waits for the person to approve its plan and its responses to a review. */
  readonly approvals: boolean
}

/**
 * What a person says to a run that waits for them.
 * @riviere-role published-language-data-structure
 */
export type RunReply =
  | { readonly kind: 'approve' }
  | { readonly kind: 'change'; readonly text: string }
  | { readonly kind: 'answer'; readonly text: string }
  | { readonly kind: 'continue' }

/**
 * A reply together with the wait that the person looked at when they wrote it.
 * @riviere-role published-language-data-structure
 */
export interface RunReplyRequest {
  readonly seen: Pick<RunWait, 'number' | 'runId' | 'version'>
  readonly reply: RunReply
}
