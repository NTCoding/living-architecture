import { BranchName, StartingPoint } from '@living-architecture/dev-workflow-v3-domain-model'

type BranchDistance = { readonly ahead: number; readonly behind: number }

type ReadBranchState = (request: {
  readonly branch: string
  readonly worktreePath: string
}) => Promise<{
  readonly defaultBranch: string
  readonly checkout: {
    readonly clean: boolean
    readonly fromDefault: BranchDistance
  }
  readonly target: {
    readonly branch: string
    readonly fromDefault: BranchDistance | null
    readonly checkedOutAt: string | null
    readonly isUnused: boolean
  }
}>

type PrepareWorktree = (request: {
  readonly worktreePath: string
  readonly branch: string
  readonly from: string
}) => Promise<void>

/** @riviere-role command-use-case-input */
export interface PrepareBranchInput {
  readonly issueNumber: number
  readonly issueTitle: string
  readonly worktreesDirectory: string
  readonly attempt: number
}

/** @riviere-role command-use-case-result */
export interface PrepareBranchResult {
  readonly worktreePath: string
  readonly branch: string
}

/** @riviere-role command-use-case */
export class PrepareBranch {
  constructor(
    private readonly readBranchState: ReadBranchState,
    private readonly prepareWorktree: PrepareWorktree,
    private readonly tellPerson: (notice: string) => void,
  ) {}

  async execute(input: PrepareBranchInput): Promise<PrepareBranchResult> {
    const branch = BranchName.fromIssueNumberAndTitle(
      input.issueNumber,
      input.issueTitle,
      input.attempt,
    ).value()
    const worktreePath = `${input.worktreesDirectory}/${branch}`
    const state = await this.readBranchState({ branch, worktreePath })
    const startingPoint = StartingPoint.parse(state)
    startingPoint.requireFreeBranch()
    const notice = startingPoint.notice()
    if (notice !== null) this.tellPerson(notice)
    await this.prepareWorktree({ worktreePath, branch, from: `origin/${state.defaultBranch}` })
    return { worktreePath, branch }
  }
}
