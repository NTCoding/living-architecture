import { PullRequestFeedback } from '@living-architecture/dev-workflow-v3-domain-model'

const ATTEMPTS = 40
const SECONDS_BETWEEN_ATTEMPTS = 15

/** @riviere-role command-use-case-input */
export interface WaitForCodeRabbitInput {
  readonly pullRequestNumber: number
  readonly commitSha: string
}

/** @riviere-role command-use-case-result */
export interface WaitForCodeRabbitResult {
  readonly status: 'reviewed' | 'rate-limited' | 'not-reviewed'
  readonly approves: boolean
}

/**
 * Waits until CodeRabbit has reviewed the commit or refuses to, and gives up after ten minutes.
 *
 * @riviere-role command-use-case
 */
export class WaitForCodeRabbit {
  constructor(
    private readonly readConversation: (pullRequestNumber: number) => Promise<unknown>,
    private readonly wait: (seconds: number) => Promise<void>,
  ) {}

  async execute(input: WaitForCodeRabbitInput): Promise<WaitForCodeRabbitResult> {
    const progress = { attemptsLeft: ATTEMPTS }
    for (;;) {
      const feedback = PullRequestFeedback.parse(
        await this.readConversation(input.pullRequestNumber),
      )
      const review = feedback.codeRabbitReview(input.commitSha)
      progress.attemptsLeft -= 1
      if (review.status !== 'not-reviewed' || progress.attemptsLeft === 0) return review
      await this.wait(SECONDS_BETWEEN_ATTEMPTS)
    }
  }
}
