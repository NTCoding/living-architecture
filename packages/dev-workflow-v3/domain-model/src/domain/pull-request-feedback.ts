import { z } from 'zod'
import { FeedbackItem } from './feedback-item'
import { PullRequestComment } from './pull-request-comment'
import { ReviewThread } from './review-thread'

const RATE_LIMITED = /rate limit/i

const REVIEW_SCHEMA = z.object({
  state: z.enum(['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED', 'PENDING']),
  commitSha: z.string().nullable(),
  comment: z.unknown(),
})

const FEEDBACK_SCHEMA = z.object({
  threads: z.array(z.unknown()),
  reviews: z.array(REVIEW_SCHEMA),
  comments: z.array(z.unknown()),
})

type SubmittedReview = {
  readonly state: z.infer<typeof REVIEW_SCHEMA>['state']
  readonly commitSha: string | null
  readonly comment: PullRequestComment
}

/**
 * Everything that was written on a pull request: the threads, the reviews and the conversation.
 *
 * @riviere-role value-object
 */
export class PullRequestFeedback {
  declare private readonly brand: 'PullRequestFeedback'

  private constructor(
    private readonly threads: readonly ReviewThread[],
    private readonly reviews: readonly SubmittedReview[],
    private readonly comments: readonly PullRequestComment[],
  ) {}

  static parse(value: unknown): PullRequestFeedback {
    const written = FEEDBACK_SCHEMA.parse(value)
    return new PullRequestFeedback(
      written.threads.map((thread) => ReviewThread.parse(thread)),
      written.reviews.map((review) => ({
        state: review.state,
        commitSha: review.commitSha,
        comment: PullRequestComment.parse(review.comment),
      })),
      written.comments.map((comment) => PullRequestComment.parse(comment)),
    )
  }

  /** What CodeRabbit has done with this commit so far. */
  codeRabbitReview(commitSha: string): {
    readonly status: 'reviewed' | 'rate-limited' | 'not-reviewed'
    readonly approves: boolean
  } {
    const review = this.reviews.findLast(
      (candidate) =>
        candidate.comment.isFromCodeRabbit() &&
        candidate.commitSha === commitSha &&
        candidate.state !== 'PENDING',
    )
    if (review !== undefined) {
      return { status: 'reviewed', approves: review.state !== 'CHANGES_REQUESTED' }
    }
    const last = this.comments.findLast((comment) => comment.isFromCodeRabbit())
    return last !== undefined && RATE_LIMITED.test(last.body())
      ? { status: 'rate-limited', approves: false }
      : { status: 'not-reviewed', approves: false }
  }

  /** The comments and reviews that nobody has dealt with yet. */
  items(from: { readonly outsiders: boolean }): readonly FeedbackItem[] {
    const threads = this.threads
      .filter((thread) => thread.needsWork())
      .map((thread) => thread.item())
    return [...threads, ...this.unansweredReviews()].filter(
      (item) => from.outsiders || !item.isFromOutsider(),
    )
  }

  /** The reviewers whose last review still blocks the pull request. */
  changesRequestedBy(): readonly string[] {
    return this.blockingReviews().map((review) => review.comment.raisedBy())
  }

  openThreads(): readonly ReviewThread[] {
    return this.threads.filter((thread) => thread.isOpen())
  }

  threadStartedBy(commentId: number): ReviewThread | null {
    return this.threads.find((thread) => thread.rootComment().id() === commentId) ?? null
  }

  decisions(): readonly string[] {
    return this.threads.flatMap((thread) => thread.decision() ?? [])
  }

  private blockingReviews(): readonly SubmittedReview[] {
    return this.reviews.filter(
      (review, index) =>
        review.state === 'CHANGES_REQUESTED' &&
        !this.reviews
          .slice(index + 1)
          .some(
            (later) =>
              later.comment.author() === review.comment.author() &&
              (later.state === 'APPROVED' || later.state === 'CHANGES_REQUESTED'),
          ),
    )
  }

  /** A review with no words of its own only points at its threads. */
  private unansweredReviews(): readonly FeedbackItem[] {
    return this.blockingReviews()
      .filter((review) => review.comment.body().trim() !== '' && !this.isAnswered(review.comment))
      .map(({ comment }) =>
        FeedbackItem.from(
          comment,
          { threadId: null, file: null, line: null },
          { words: comment.body(), agreed: null },
        ),
      )
  }

  private isAnswered(asked: PullRequestComment): boolean {
    return this.comments.some(
      (comment) => comment.writer() === 'agent' && comment.body().includes(asked.url()),
    )
  }
}
