/** @riviere-role published-language-enumeration */
export const FINDING_STATUSES = ['open', 'fixed', 'partly-fixed', 'not-fixed'] as const

/** @riviere-role published-language-enumeration-type */
export type FindingStatus = (typeof FINDING_STATUSES)[number]

/**
 * A problem that a reviewer found in a pull request, with what the agents did about it.
 * @riviere-role published-language-data-structure
 */
export interface ReviewFinding {
  /** The review that found it, as the timeline calls it. */
  readonly foundIn: string
  readonly reviewer: string
  /** The file, and the line when it is about one. */
  readonly place?: string | undefined
  /** As Markdown. */
  readonly problem: string
  readonly status: FindingStatus
  /** What the agents wrote about their fix, as Markdown. Missing while it is open. */
  readonly fix?: string | undefined
  /** The comment on GitHub, where the finding and the reply to it are. */
  readonly url: string
}
