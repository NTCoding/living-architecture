import {
  CodeRabbitNotice,
  PullRequestFeedback,
} from '@living-architecture/dev-workflow-v3-domain-model'

/** Half an hour. */
const LOOKS = 120
const SECONDS_BETWEEN_LOOKS = 15

/** CodeRabbit starts by itself. After ten minutes of silence it may have missed the push. */
const LOOKS_BEFORE_ASKING = 40

/** @riviere-role command-use-case-input */
export interface WaitForCodeRabbitInput {
  readonly pullRequestNumber: number
  readonly commitSha: string
}

/** @riviere-role command-use-case-result */
export interface WaitForCodeRabbitResult {
  readonly status: 'reviewed' | 'rate-limited' | 'skipped' | 'not-reviewed'
  readonly approves: boolean
  /** Why it didn't review, in its own words, or null when it reviewed or said nothing. */
  readonly reason: string | null
}

type Collaborators = {
  readonly readConversation: (pullRequestNumber: number) => Promise<unknown>
  readonly readCommitStatuses: (commitSha: string) => Promise<unknown>
  readonly askForReview: (pullRequestNumber: number) => Promise<unknown>
  readonly wait: (seconds: number) => Promise<void>
}

/**
 * Waits until CodeRabbit has reviewed the commit or refuses to. It asks once for the review when
 * nothing happens, and gives up after half an hour.
 *
 * @riviere-role command-use-case
 */
export class WaitForCodeRabbit {
  constructor(private readonly collaborators: Collaborators) {}

  async execute(input: WaitForCodeRabbitInput): Promise<WaitForCodeRabbitResult> {
    return await this.look(input, 1)
  }

  private async look(
    input: WaitForCodeRabbitInput,
    lookNumber: number,
  ): Promise<WaitForCodeRabbitResult> {
    const { readConversation, readCommitStatuses, askForReview, wait } = this.collaborators
    const feedback = PullRequestFeedback.parse(await readConversation(input.pullRequestNumber))
    const check = CodeRabbitNotice.parseIfGiven(await readCommitStatuses(input.commitSha))
    const review = feedback.codeRabbitReview(input.commitSha, check)
    if (review.status !== 'not-reviewed' || lookNumber === LOOKS) return review
    if (lookNumber === LOOKS_BEFORE_ASKING && check === null) {
      await askForReview(input.pullRequestNumber)
    }
    await wait(SECONDS_BETWEEN_LOOKS)
    return await this.look(input, lookNumber + 1)
  }
}
