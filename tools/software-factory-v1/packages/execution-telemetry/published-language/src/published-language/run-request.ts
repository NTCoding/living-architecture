import type { RunSettings } from './run-settings'
import type { RunWait } from './run-wait'

/** @riviere-role published-language-enumeration */
export const RUN_WORKS = ['build-issue', 'review-pull-request', 'address-feedback'] as const

/** @riviere-role published-language-enumeration-type */
export type RunWork = (typeof RUN_WORKS)[number]

/**
 * The moments at which a run stops until the person approves what comes next.
 * @riviere-role published-language-data-structure
 */
export interface RunApprovals {
  /** When the plan is written, before any code. */
  readonly plan: boolean
  /** After each AI review, before the fixes. */
  readonly fixes: boolean
}

/**
 * A run that a person wants to start.
 * @riviere-role published-language-data-structure
 */
export interface RunRequest {
  readonly work: RunWork
  /** The number of the issue to build or of the pull request to work on. */
  readonly number: number
  readonly settings: RunSettings
  readonly approvals: RunApprovals
}

/**
 * What a person says to a run that waits for them.
 * @riviere-role published-language-data-structure
 */
export type RunReply =
  | { readonly kind: 'approve' }
  | { readonly kind: 'answer'; readonly text: string; readonly conversation: number }
  | { readonly kind: 'continue' }
  | { readonly kind: 'skip' }

/**
 * A reply together with the wait that the person looked at when they wrote it.
 * @riviere-role published-language-data-structure
 */
export interface RunReplyRequest {
  readonly seen: Pick<RunWait, 'number' | 'runId' | 'version'>
  readonly reply: RunReply
}
