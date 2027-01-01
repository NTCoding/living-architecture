import {
  CommentMarker,
  PullRequestFeedback,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { FeedbackResolution } from './address-feedback'

type ReplyToReviewComment = (request: {
  readonly pullRequestNumber: number
  readonly commentId: number
  readonly body: string
}) => Promise<void>

type CommentOnPullRequest = (request: {
  readonly pullRequestNumber: number
  readonly body: string
}) => Promise<unknown>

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
 * Tells the person who gave the feedback once what was done about it. An earlier try that lost its
 * process can have told them already.
 *
 * @riviere-role command-use-case
 */
export class AnswerFeedback {
  constructor(
    private readonly replyToReviewComment: ReplyToReviewComment,
    private readonly commentOnPullRequest: CommentOnPullRequest,
    private readonly readConversation: (pullRequestNumber: number) => Promise<unknown>,
  ) {}

  async execute(input: AnswerFeedbackInput): Promise<AnswerFeedbackResult> {
    const { item, resolution, pullRequestNumber } = input
    const isDone = input.planned && resolution.outcome === 'addressed'
    const marker = CommentMarker.fromResponse(input.cycleNumber, isDone ? 'done' : 'answer')
    const reply = marker.before(resolution.response)
    const before = PullRequestFeedback.parse(await this.readConversation(pullRequestNumber))
    if (item.inThread) {
      const { commentId } = item
      if (!before.hasPostedReply({ commentId, body: reply })) {
        await this.replyToReviewComment({ pullRequestNumber, commentId, body: reply })
      }
      return { body: reply }
    }
    const answered = item.url === '' ? item.headline : item.url
    const body = `${reply}\n\nIn reply to: ${answered}`
    if (before.postedComment(body) === null) {
      await this.commentOnPullRequest({ pullRequestNumber, body })
    }
    return { body }
  }
}
