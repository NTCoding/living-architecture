import { z } from 'zod'

const STANDARD_MAXIMUM_REVIEW_CYCLES = 3

/** How often the agents may still work on the failed checks of GitHub after the last review. */
const CYCLES_FOR_THE_CHECKS = 3

/** @riviere-role value-object */
export class ReviewCycleLimit {
  declare private readonly brand: 'ReviewCycleLimit'

  private constructor(readonly maximum: number) {}

  static singleton(): ReviewCycleLimit {
    return new ReviewCycleLimit(STANDARD_MAXIMUM_REVIEW_CYCLES)
  }

  static parse(value: unknown): ReviewCycleLimit {
    return new ReviewCycleLimit(z.number().int().positive().parse(value))
  }

  isReached(cycleNumber: number): boolean {
    return cycleNumber >= this.maximum
  }

  /** Whether the reviewers are done, so the cycle only handles the checks of GitHub. */
  isPassed(cycleNumber: number): boolean {
    return cycleNumber > this.maximum
  }

  /** The last cycle that a run can have, with the cycles for the checks of GitHub. */
  lastCycle(): number {
    return this.maximum + CYCLES_FOR_THE_CHECKS
  }
}
