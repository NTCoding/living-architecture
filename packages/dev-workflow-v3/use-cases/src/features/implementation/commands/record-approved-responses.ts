import {
  FeedbackResponses,
  ScopeAmendment,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { FeedbackResponse } from '@living-architecture/dev-workflow-v3-domain-model'
import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'
import type { ReplyToReviewComment } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/reply-to-review-comment'
import type { CollectedFeedbackItem } from './collect-feedback'

/** @riviere-role command-use-case-input */
export interface RecordApprovedResponsesInput {
  readonly pullRequestNumber: number
  readonly pullRequestBody: string
  readonly cycleNumber: number
  readonly items: readonly CollectedFeedbackItem[]
  readonly responses: readonly unknown[]
}

/** @riviere-role command-use-case-result */
export interface RecordApprovedResponsesResult {
  readonly itemsToAddress: readonly CollectedFeedbackItem[]
  readonly pullRequestBody: string
}

type PullRequestWrites = {
  readonly replyToReviewComment: ReplyToReviewComment
  readonly commentOnPullRequest: CommentOnPullRequest
  readonly resolveReviewThread: (request: { readonly threadId: string }) => Promise<void>
  readonly readBody: (pullRequestNumber: number) => Promise<string>
  readonly replaceBody: (request: {
    readonly pullRequestNumber: number
    readonly body: string
  }) => Promise<void>
}

/**
 * Writes down on GitHub what the person approved, before any code changes. A rejection is
 * finished here. A fix stays open until its change is pushed.
 *
 * @riviere-role command-use-case
 */
export class RecordApprovedResponses {
  constructor(private readonly pullRequest: PullRequestWrites) {}

  async execute(input: RecordApprovedResponsesInput): Promise<RecordApprovedResponsesResult> {
    const approved = FeedbackResponses.parse(input.responses)
    for (const item of input.items) {
      const response = approved.responseTo(item.commentId)
      if (response !== null) await this.record(input, item, response)
    }
    return {
      itemsToAddress: input.items.filter(
        (item) => approved.responseTo(item.commentId)?.action() !== 'reject',
      ),
      pullRequestBody: await this.amendedBody(input, approved.scopeChanges()),
    }
  }

  private async record(
    input: RecordApprovedResponsesInput,
    item: CollectedFeedbackItem,
    response: FeedbackResponse,
  ): Promise<void> {
    const { pullRequestNumber, cycleNumber } = input
    const body = response.approvedReply(cycleNumber)
    if (item.inThread) {
      await this.pullRequest.replyToReviewComment({
        pullRequestNumber,
        commentId: item.commentId,
        body,
      })
    } else {
      // The link marks the request as answered, so only a rejection repeats it here.
      const about =
        response.action() === 'reject' && item.url !== ''
          ? `In reply to: ${item.url}`
          : `About: ${item.headline}`
      await this.pullRequest.commentOnPullRequest({
        pullRequestNumber,
        body: `${body}\n\n${about}`,
      })
    }
    if (response.action() === 'reject' && item.threadId !== null) {
      await this.pullRequest.resolveReviewThread({ threadId: item.threadId })
    }
  }

  private async amendedBody(
    input: RecordApprovedResponsesInput,
    changes: readonly string[],
  ): Promise<string> {
    if (changes.length === 0) return input.pullRequestBody
    const current = await this.pullRequest.readBody(input.pullRequestNumber)
    const body = ScopeAmendment.parse(changes).recordedIn(current)
    if (body !== current) {
      await this.pullRequest.replaceBody({ pullRequestNumber: input.pullRequestNumber, body })
    }
    return body
  }
}
