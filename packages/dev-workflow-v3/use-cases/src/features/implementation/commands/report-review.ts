import { ReviewCycleLimit } from '@living-architecture/dev-workflow-v3-domain-model'
import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'

/** @riviere-role command-use-case-input */
export interface ReportReviewInput {
  /** Whether a whole run is ready for a person or only a review has finished. */
  readonly kind: 'ready' | 'reviewed'
  readonly pullRequestNumber: number
  readonly cycleNumber: number
  readonly approved: boolean
  readonly reviewers: readonly string[]
  readonly reviewerStatuses: Readonly<Record<string, string>>
  /** The reasons stay out of the comment, because they can contain private details. */
  readonly unfinishedReviews: readonly { readonly reviewer: string }[]
  readonly coderabbitStatus: 'reviewed' | 'rate-limited' | 'skipped' | 'not-reviewed'
  /** Why CodeRabbit didn't review, in its own words, or null when it gave no reason. */
  readonly coderabbitReason: string | null
  /** Null when nobody waited for the checks on GitHub. */
  readonly githubChecks: 'passed' | 'left-out' | null
  readonly openThreads: readonly string[]
  readonly changesRequestedBy: readonly string[]
}

/** @riviere-role command-use-case-result */
export interface ReportReviewResult {
  readonly body: string
}

/**
 * Comments the verdicts on the pull request, with everything a person still has to look at.
 *
 * @riviere-role command-use-case
 */
export class ReportReview {
  constructor(private readonly commentOnPullRequest: CommentOnPullRequest) {}

  async execute(input: ReportReviewInput): Promise<ReportReviewResult> {
    const body = (input.kind === 'ready' ? readyComment(input) : reviewedComment(input)).join('\n')
    await this.commentOnPullRequest({ pullRequestNumber: input.pullRequestNumber, body })
    return { body }
  }
}

function reviewedComment(input: ReportReviewInput): readonly string[] {
  return [
    '[dev-workflow-v3] The review has finished.',
    '',
    ...verdicts(input),
    ...(input.unfinishedReviews.length === 0 ? [] : ['', ...unfinishedReviews(input)]),
  ]
}

function readyComment(input: ReportReviewInput): readonly string[] {
  return [
    '[dev-workflow-v3] The software factory has finished with this pull request.',
    '',
    `Review cycles run: ${String(Math.min(input.cycleNumber, ReviewCycleLimit.singleton().maximum))}`,
    input.approved ? 'The reviewers approved the change.' : 'The review cycle limit was reached.',
    input.githubChecks === 'passed'
      ? 'All checks on GitHub passed.'
      : 'Not all checks on GitHub passed. A person decided to go on without them.',
    '',
    ...verdicts(input),
    `- coderabbit: ${coderabbitVerdict(input.coderabbitStatus)}`,
    '',
    ...openWork(input),
    'A person reviews and merges from here.',
  ]
}

function verdicts(input: ReportReviewInput): readonly string[] {
  return [
    'Verdicts:',
    ...input.reviewers.map(
      (reviewer) => `- ${reviewer}: ${input.reviewerStatuses[reviewer] ?? 'DID_NOT_RUN'}`,
    ),
  ]
}

function unfinishedReviews(input: ReportReviewInput): readonly string[] {
  return [
    'These reviewers did not finish their review. The page of the run in the Software Factory shows why:',
    ...input.unfinishedReviews.map(({ reviewer }) => `- ${reviewer}`),
  ]
}

function openWork(input: ReportReviewInput): readonly string[] {
  return [
    ...(input.unfinishedReviews.length === 0 ? [] : [...unfinishedReviews(input), '']),
    ...(input.coderabbitStatus === 'reviewed'
      ? []
      : [
          "CodeRabbit didn't review the last commit. Ask it for a review or decide without one.",
          ...(input.coderabbitReason === null ? [] : [`Its reason: ${input.coderabbitReason}`]),
          '',
        ]),
    ...(input.openThreads.length === 0
      ? []
      : ['Threads that are still open:', ...input.openThreads.map((thread) => `- ${thread}`), '']),
    ...(input.changesRequestedBy.length === 0
      ? []
      : [`These reviewers still request changes: ${input.changesRequestedBy.join(', ')}`, '']),
  ]
}

function coderabbitVerdict(status: ReportReviewInput['coderabbitStatus']): string {
  switch (status) {
    case 'reviewed':
      return 'REVIEWED'
    case 'rate-limited':
      return 'SKIPPED - RATE LIMITED'
    case 'skipped':
      return 'SKIPPED'
    case 'not-reviewed':
      return 'DID NOT REVIEW'
  }
}
