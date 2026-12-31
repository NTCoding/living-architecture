import { IssueOrPullRequestNumber } from '@living-architecture/dev-workflow-v3-domain-model'
import type { OpenReviewThreadsLoader } from '../data-access/review-threads/open-review-threads-loader'
import type { OpenReviewThreads } from './open-review-threads'

/** @riviere-role query-model-use-case-input */
export interface ListReviewThreadsInput {
  /** The number of the pull request, as typed. */
  readonly pullRequestNumber: string
}

/** @riviere-role query-model-use-case */
export class ListReviewThreads {
  constructor(private readonly threads: OpenReviewThreadsLoader) {}

  async execute(input: ListReviewThreadsInput): Promise<OpenReviewThreads> {
    return await this.threads.load(IssueOrPullRequestNumber.parse(input.pullRequestNumber).value())
  }
}
