import { PullRequestCheckout } from '@living-architecture/dev-workflow-v3-domain-model'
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
  readonly headSha: string
  readonly linkedIssues: OpenPullRequestForReviewResult['linkedIssues']
}

type ReadCheckout = (branch: string) => Promise<{
  readonly checkedOutAt: string | null
  readonly clean: boolean
  readonly ahead: number
  readonly behind: number
}>

type AddWorktree = (request: {
  readonly worktreePath: string
  readonly branch: string
  readonly from: string
}) => Promise<void>

const NO_LOCAL_BRANCH = { checkedOutAt: null, clean: true, ahead: 0, behind: 0 }

/**
 * Finds or creates the worktree where the branch of a pull request can change.
 *
 * @riviere-role command-use-case
 */
export class OpenPullRequestBranch {
  constructor(
    private readonly readDetails: (pullRequestNumber: number) => Promise<PullRequestDetails>,
    private readonly readCheckout: ReadCheckout,
    private readonly addWorktree: AddWorktree,
  ) {}

  async execute(input: OpenPullRequestForReviewInput): Promise<OpenPullRequestForReviewResult> {
    const {
      headBranch: branch,
      headSha,
      isOpen,
      isFromFork,
      ...details
    } = await this.readDetails(input.pullRequestNumber)
    const facts = { pullRequestNumber: input.pullRequestNumber, isOpen, isFromFork, branch }
    PullRequestCheckout.parse({ ...facts, ...NO_LOCAL_BRANCH }).requireUsable()
    const checkout = await this.readCheckout(branch)
    PullRequestCheckout.parse({ ...facts, ...checkout }).requireUsable()
    const worktreePath = checkout.checkedOutAt ?? `${input.worktreesDirectory}/${branch}`
    if (checkout.checkedOutAt === null) {
      await this.addWorktree({ worktreePath, branch, from: `origin/${branch}` })
    }
    return {
      title: details.title,
      body: details.body,
      url: details.url,
      linkedIssues: details.linkedIssues,
      branch,
      commitSha: headSha,
      worktreePath,
    }
  }
}
