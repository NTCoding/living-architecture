import {
  ReviewCycle,
  Reviewer,
  ReviewerStatuses,
  ReviewVerdict,
} from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role command-use-case-result-value */
export interface ReviewVerdictResult {
  readonly reviewer: string
  readonly status: string
  readonly findings: readonly {
    readonly file: string | null
    readonly line: number | null
    readonly rule: string | null
    readonly summary: string
  }[]
}

/** @riviere-role command-use-case-input */
export interface CloseReviewCycleInput {
  readonly cycleNumber: number
  readonly statuses: Readonly<Record<string, string>>
  readonly verdicts: readonly ReviewVerdictResult[]
  /** The reviewers that stopped before they returned a verdict. */
  readonly unfinished: readonly string[]
}

/** @riviere-role command-use-case-result */
export interface CloseReviewCycleResult {
  readonly cycleNumber: number
  readonly statuses: Readonly<Record<string, string>>
  readonly reviewersToRun: readonly string[]
  readonly reviewersLeftOut: readonly string[]
  readonly limitReached: boolean
}

/** @riviere-role command-use-case */
export class CloseReviewCycle {
  execute(input: CloseReviewCycleInput): CloseReviewCycleResult {
    const judged = input.verdicts
      .map((verdict) => ReviewVerdict.parse(verdict))
      .reduce(
        (current, verdict) => current.recordVerdict(verdict),
        ReviewCycle.start({
          cycleNumber: input.cycleNumber,
          statuses: ReviewerStatuses.parse(input.statuses),
        }),
      )
    const cycle = input.unfinished.reduce(
      (current, reviewer) => current.recordUnfinished(Reviewer.fromName(reviewer)),
      judged,
    )
    const plan = cycle.reviewersToRun()
    return {
      cycleNumber: cycle.cycleNumber(),
      statuses: cycle.statuses().toJSON(),
      reviewersToRun: plan.included().map((reviewer) => reviewer.name()),
      reviewersLeftOut: plan.excluded().map((reviewer) => reviewer.name()),
      limitReached: cycle.isLimitReached(),
    }
  }
}
