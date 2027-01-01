import { BranchName } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role command-use-case-input */
export interface PushBranchInput {
  readonly worktreePath: string
  readonly branch: string
}

/** @riviere-role command-use-case-result */
export interface PushBranchResult {
  readonly branch: string
}

/** @riviere-role command-use-case */
export class PushBranch {
  constructor(private readonly pushBranch: (request: PushBranchInput) => Promise<void>) {}

  async execute(input: PushBranchInput): Promise<PushBranchResult> {
    const branch = BranchName.parse(input.branch)
    await this.pushBranch({ worktreePath: input.worktreePath, branch: branch.value() })
    return { branch: branch.value() }
  }
}
