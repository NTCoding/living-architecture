/**
 * One thing the delivery plan promises. Its markdown is the whole section the plan writes about it,
 * heading included, and its issue number is there once GitHub has an issue for it.
 *
 * @riviere-role published-language-data-structure
 */
export interface PlannedDeliverable {
  readonly milestoneCode: string
  readonly code: string
  readonly title: string
  readonly markdown: string
  readonly acceptanceCriteria: readonly string[]
  /** The codes of the deliverables that have to be finished first. */
  readonly dependsOn: readonly string[]
  readonly issueNumber?: number | undefined
}

/** @riviere-role published-language-data-structure */
export interface PlannedMilestone {
  readonly code: string
  readonly title: string
  readonly deliverables: readonly PlannedDeliverable[]
}
