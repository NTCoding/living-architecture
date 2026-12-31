import { Reviewers } from '@living-architecture/dev-workflow-v3-domain-model'
import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'

/** @riviere-role command-use-case-input */
export interface StartReviewInput {
  readonly pullRequestNumber: number
  readonly reviewers: readonly string[]
  readonly linkedIssues: number
}

/** @riviere-role command-use-case-result */
export interface StartReviewResult {
  readonly reviewers: readonly string[]
}

/**
 * Chooses the reviewers that can judge the pull request and shows on GitHub who starts.
 *
 * @riviere-role command-use-case
 */
export class StartReview {
  constructor(private readonly commentOnPullRequest: CommentOnPullRequest) {}

  async execute(input: StartReviewInput): Promise<StartReviewResult> {
    const chosen = Reviewers.parse(input.reviewers)
    const able = chosen.ableToReview(input.linkedIssues)
    const left = chosen.all().filter((reviewer) => !able.includes(reviewer))
    await this.commentOnPullRequest({
      pullRequestNumber: input.pullRequestNumber,
      body: [
        '[dev-workflow-v3] Code review started via manual trigger.',
        '',
        'Agents started:',
        ...able.all().map((reviewer) => `- ${reviewer.name()}`),
        '',
        'Agents not started:',
        ...(left.length === 0
          ? ['- None']
          : left.map((reviewer) => `- ${reviewer.name()}: no linked issue`)),
      ].join('\n'),
    })
    return { reviewers: able.all().map((reviewer) => reviewer.name()) }
  }
}
