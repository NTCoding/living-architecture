import type { ChangeRequest } from './change-request'

/**
 * Whose turn it is in a change request that no run of the factory knows.
 * @riviere-role value-object
 */
export class ChangeRequestReading {
  declare private readonly brand: 'ChangeRequestReading'

  private constructor(private readonly changeRequest: ChangeRequest) {}

  static fromChangeRequest(changeRequest: ChangeRequest): ChangeRequestReading {
    return new ChangeRequestReading(changeRequest)
  }

  /** The reviewers approved it, so the person has the last look and merges it. */
  isReadyForReview(): boolean {
    const { state, isDraft, reviewDecision } = this.changeRequest
    return state === 'open' && !isDraft && reviewDecision === 'approved'
  }
}
