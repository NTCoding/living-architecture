import { CommentMarker } from '@living-architecture/dev-workflow-v3-domain-model'
import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'
import type { ReplyToReviewComment } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/reply-to-review-comment'
import type { FeedbackResolution } from './address-feedback'

/** @riviere-role command-use-case-result-value */
export interface AnsweredFeedbackItem {
  readonly commentId: number
  readonly inThread: boolean
  readonly url: string
  readonly headline: string
}

/** @riviere-role command-use-case-input */
export interface AnswerFeedbackInput {
  readonly pullRequestNumber: number
  readonly cycleNumber: number
  readonly item: AnsweredFeedbackItem
  readonly resolution: FeedbackResolution
  /** Whether a person approved the work before it was done. */
  readonly planned: boolean
}

/** @riviere-role command-use-case-result */
export interface AnswerFeedbackResult {
  readonly body: string
}

/**
 * Tells the person who gave the feedback what was done about it.
 *
 * @riviere-role command-use-case
 */
export class AnswerFeedback {
  constructor(
    private readonly replyToReviewComment: ReplyToReviewComment,
    private readonly commentOnPullRequest: CommentOnPullRequest,
  ) {}

  async execute(input: AnswerFeedbackInput): Promise<AnswerFeedbackResult> {
    const { item, resolution, pullRequestNumber } = input
    const isDone = input.planned && resolution.outcome === 'addressed'
    const marker = CommentMarker.fromResponse(input.cycleNumber, isDone ? 'done' : 'answer')
    const reply = marker.before(resolution.response)
    if (item.inThread) {
      await this.replyToReviewComment({ pullRequestNumber, commentId: item.commentId, body: reply })
      return { body: reply }
    }
    const answered = item.url === '' ? item.headline : item.url
    const body = `${reply}\n\nIn reply to: ${answered}`
    await this.commentOnPullRequest({ pullRequestNumber, body })
    return { body }
  }
}
