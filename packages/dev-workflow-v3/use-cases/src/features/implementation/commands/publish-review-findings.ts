import {
  CommentMarker,
  ReviewFinding,
  Reviewer,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'
import type { PublishReviewFinding } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/publish-review-finding'

/** @riviere-role command-use-case-result-value */
export interface ReviewFindingResult {
  readonly reviewer: string
  readonly file: string | null
  readonly line: number | null
  readonly rule: string | null
  readonly summary: string
}

/** @riviere-role command-use-case-result-value */
export interface PostedReviewFindingResult {
  readonly reviewer: string
  readonly file: string | null
  readonly line: number | null
  readonly rule: string | null
  readonly summary: string
  readonly commentId: number
  /** False when the finding is in the conversation, where nobody can reply in a thread. */
  readonly inThread: boolean
}

/** @riviere-role command-use-case-input */
export interface PublishReviewFindingsInput {
  readonly pullRequestNumber: number
  readonly cycleNumber: number
  readonly findings: readonly ReviewFindingResult[]
}

/** @riviere-role command-use-case-result */
export interface PublishReviewFindingsResult {
  readonly posted: readonly PostedReviewFindingResult[]
}

/** @riviere-role command-use-case */
export class PublishReviewFindings {
  constructor(
    private readonly publishReviewFinding: PublishReviewFinding,
    private readonly commentOnPullRequest: CommentOnPullRequest,
  ) {}

  async execute(input: PublishReviewFindingsInput): Promise<PublishReviewFindingsResult> {
    const posted: PostedReviewFindingResult[] = []
    for (const reported of input.findings) {
      posted.push({ ...reported, ...(await this.publish(input, reported)) })
    }
    return { posted }
  }

  private async publish(
    input: PublishReviewFindingsInput,
    reported: ReviewFindingResult,
  ): Promise<{ readonly commentId: number; readonly inThread: boolean }> {
    const finding = ReviewFinding.parse({
      ...reported,
      reviewer: Reviewer.fromName(reported.reviewer),
    })
    const marker = CommentMarker.fromFinding(input.cycleNumber, finding.reviewer())
    const line = finding.commentLine()
    const onTheLine =
      line === null
        ? null
        : await this.publishReviewFinding({
            pullRequestNumber: input.pullRequestNumber,
            comment: { ...line, body: marker.before(finding.body()) },
          })
    if (onTheLine !== null && onTheLine.commentId !== null) {
      return { commentId: onTheLine.commentId, inThread: true }
    }
    const { commentId } = await this.commentOnPullRequest({
      pullRequestNumber: input.pullRequestNumber,
      body: marker.before(`${finding.place()}: ${finding.body()}`),
    })
    return { commentId, inThread: false }
  }
}
