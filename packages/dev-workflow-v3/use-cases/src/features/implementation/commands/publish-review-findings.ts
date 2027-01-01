import {
  CommentMarker,
  PullRequestFeedback,
  ReviewFinding,
  Reviewer,
} from '@living-architecture/dev-workflow-v3-domain-model'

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

/** The id of the comment, or null when GitHub refuses the line. */
type CommentOnLine = (request: {
  readonly pullRequestNumber: number
  readonly comment: { readonly path: string; readonly line: number; readonly body: string }
}) => Promise<number | null>

type CommentOnPullRequest = (request: {
  readonly pullRequestNumber: number
  readonly body: string
}) => Promise<{ readonly commentId: number }>

type PostedComment = { readonly commentId: number; readonly inThread: boolean }

/**
 * Posts every finding once. An earlier try that lost its process can have posted some of them.
 *
 * @riviere-role command-use-case
 */
export class PublishReviewFindings {
  constructor(
    private readonly commentOnLine: CommentOnLine,
    private readonly commentOnPullRequest: CommentOnPullRequest,
    private readonly readConversation: (pullRequestNumber: number) => Promise<unknown>,
  ) {}

  async execute(input: PublishReviewFindingsInput): Promise<PublishReviewFindingsResult> {
    if (input.findings.length === 0) return { posted: [] }
    const before = PullRequestFeedback.parse(await this.readConversation(input.pullRequestNumber))
    const posted: PostedReviewFindingResult[] = []
    for (const reported of input.findings) {
      posted.push({ ...reported, ...(await this.publish(input, reported, before)) })
    }
    return { posted }
  }

  private async publish(
    input: PublishReviewFindingsInput,
    reported: ReviewFindingResult,
    before: PullRequestFeedback,
  ): Promise<PostedComment> {
    const finding = ReviewFinding.parse({
      ...reported,
      reviewer: Reviewer.fromName(reported.reviewer),
    })
    const marker = CommentMarker.fromFinding(input.cycleNumber, finding.reviewer())
    const line = finding.commentLine()
    const onLine = line === null ? null : { ...line, body: marker.before(finding.body()) }
    const inConversation = marker.before(`${finding.place()}: ${finding.body()}`)
    const earlier = postedEarlier(before, onLine, inConversation)
    if (earlier !== null) return earlier
    const onTheLine =
      onLine === null
        ? null
        : await this.commentOnLine({
            pullRequestNumber: input.pullRequestNumber,
            comment: onLine,
          })
    if (onTheLine !== null) return { commentId: onTheLine, inThread: true }
    const { commentId } = await this.commentOnPullRequest({
      pullRequestNumber: input.pullRequestNumber,
      body: inConversation,
    })
    return { commentId, inThread: false }
  }
}

function postedEarlier(
  before: PullRequestFeedback,
  onLine: { readonly path: string; readonly line: number; readonly body: string } | null,
  inConversation: string,
): PostedComment | null {
  const thread = onLine === null ? null : before.postedFinding(onLine)
  if (thread !== null) return { commentId: thread.id(), inThread: true }
  const comment = before.postedComment(inConversation)
  return comment === null ? null : { commentId: comment.id(), inThread: false }
}
