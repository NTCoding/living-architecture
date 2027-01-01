import { RepositoryInstructions } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role command-use-case-input */
export interface OpenPullRequestForReviewInput {
  readonly pullRequestNumber: number
  readonly worktreesDirectory: string
  /** The run that opens the pull request. */
  readonly runId: string
}

/** @riviere-role command-use-case-result */
export interface OpenPullRequestForReviewResult {
  readonly title: string
  readonly body: string
  readonly url: string
  readonly linkedIssues: readonly {
    readonly number: number
    readonly title: string
    readonly body: string
  }[]
  readonly branch: string
  /** The branch that the pull request merges into. */
  readonly baseBranch: string
  readonly isFromFork: boolean
  readonly commitSha: string
  readonly worktreePath: string
}

type PullRequestDetails = {
  readonly title: string
  readonly body: string
  readonly url: string
  readonly headBranch: string
  readonly headSha: string
  readonly baseBranch: string
  readonly isFromFork: boolean
  readonly linkedIssues: OpenPullRequestForReviewResult['linkedIssues']
}

type AddReviewWorktree = (request: {
  readonly worktreePath: string
  readonly pullRequestNumber: number
  readonly commitSha: string
}) => Promise<void>

type UseOwnInstructions = (request: {
  readonly worktreePath: string
  readonly fileNames: readonly string[]
  readonly folders: readonly string[]
}) => Promise<void>

/**
 * Checks out the head of a pull request without its branch, so a review can't change anything. The
 * reviewers of a fork follow the instructions of this repository and not the ones of the fork.
 *
 * @riviere-role command-use-case
 */
export class OpenPullRequestForReview {
  constructor(
    private readonly readDetails: (pullRequestNumber: number) => Promise<PullRequestDetails>,
    private readonly addWorktree: AddReviewWorktree,
    private readonly useOwnInstructions: UseOwnInstructions,
  ) {}

  async execute(input: OpenPullRequestForReviewInput): Promise<OpenPullRequestForReviewResult> {
    const details = await this.readDetails(input.pullRequestNumber)
    const worktreePath = `${input.worktreesDirectory}/pull-request-${String(input.pullRequestNumber)}-at-${details.headSha.slice(0, 12)}`
    await this.addWorktree({
      worktreePath,
      pullRequestNumber: input.pullRequestNumber,
      commitSha: details.headSha,
    })
    if (details.isFromFork) {
      const instructions = RepositoryInstructions.singleton()
      await this.useOwnInstructions({
        worktreePath,
        fileNames: instructions.fileNames(),
        folders: instructions.folders(),
      })
    }
    return {
      title: details.title,
      body: details.body,
      url: details.url,
      linkedIssues: details.linkedIssues,
      branch: details.headBranch,
      baseBranch: details.baseBranch,
      isFromFork: details.isFromFork,
      commitSha: details.headSha,
      worktreePath,
    }
  }
}
