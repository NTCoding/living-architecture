import {
  PullRequestCheckout,
  PullRequestToChange,
  RunId,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type {
  OpenPullRequestForReviewInput,
  OpenPullRequestForReviewResult,
} from './open-pull-request-for-review'

type PullRequestDetails = {
  readonly title: string
  readonly body: string
  readonly url: string
  readonly isOpen: boolean
  readonly isFromFork: boolean
  readonly headBranch: string
  readonly baseBranch: string
  readonly linkedIssues: OpenPullRequestForReviewResult['linkedIssues']
}

type ReadCheckout = (branch: string) => Promise<{
  readonly commitSha: string
  readonly checkedOutAt: string | null
  readonly clean: boolean
  readonly ahead: number
}>

type AddWorktree = (request: {
  readonly worktreePath: string
  readonly from: string
}) => Promise<void>

/**
 * Creates a worktree of the factory's own at the newest commit of the branch on GitHub. A person
 * can have the same branch checked out, because the worktree has no branch.
 *
 * @riviere-role command-use-case
 */
export class OpenPullRequestBranch {
  constructor(
    private readonly readDetails: (pullRequestNumber: number) => Promise<PullRequestDetails>,
    private readonly readCheckout: ReadCheckout,
    private readonly addWorktree: AddWorktree,
    private readonly tellPerson: (notice: string) => void,
  ) {}

  async execute(input: OpenPullRequestForReviewInput): Promise<OpenPullRequestForReviewResult> {
    const {
      headBranch: branch,
      isOpen,
      isFromFork,
      ...details
    } = await this.readDetails(input.pullRequestNumber)
    PullRequestToChange.parse({
      number: input.pullRequestNumber,
      isOpen,
      isFromFork,
    }).requireChangeable()
    const checkout = await this.readCheckout(branch)
    const notice = PullRequestCheckout.parse({ branch, ...checkout }).notice()
    if (notice !== null) this.tellPerson(notice)
    const worktreePath = `${input.worktreesDirectory}/${RunId.parse(input.runId).value()}`
    await this.addWorktree({ worktreePath, from: checkout.commitSha })
    return {
      title: details.title,
      body: details.body,
      url: details.url,
      linkedIssues: details.linkedIssues,
      branch,
      baseBranch: details.baseBranch,
      isFromFork,
      commitSha: checkout.commitSha,
      worktreePath,
    }
  }
}
