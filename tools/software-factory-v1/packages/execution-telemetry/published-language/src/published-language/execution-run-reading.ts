import type { ExecutionRunSummary } from './execution-run'

/**
 * Whose turn it is in a run: the agents work on it, or the person has to do something.
 * @riviere-role value-object
 */
export class ExecutionRunReading {
  declare private readonly brand: 'ExecutionRunReading'

  private constructor(private readonly run: ExecutionRunSummary) {}

  static fromSummary(run: ExecutionRunSummary): ExecutionRunReading {
    return new ExecutionRunReading(run)
  }

  /** The agents are done with the pull request. It is open until its ticket is closed. */
  isReadyForReview(): boolean {
    const { status, boardColumn, prNumber, issueClosed } = this.run
    if (issueClosed === true) {
      return false
    }
    return status === 'running'
      ? boardColumn === 'human-review'
      : status === 'completed' && prNumber !== undefined
  }

  waitsForPerson(): boolean {
    const { status, issueClosed } = this.run
    const hasStopped = status === 'suspended' || status === 'failed'
    return (hasStopped && issueClosed !== true) || this.isReadyForReview()
  }
}
