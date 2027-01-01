/** @riviere-role command-use-case-input */
export interface InstallDependenciesInput {
  readonly worktreePath: string
}

/** @riviere-role command-use-case-result */
export interface InstallDependenciesResult {
  readonly worktreePath: string
}

/** @riviere-role command-use-case */
export class InstallDependencies {
  constructor(
    private readonly installDependencies: (request: InstallDependenciesInput) => Promise<void>,
  ) {}

  async execute(input: InstallDependenciesInput): Promise<InstallDependenciesResult> {
    await this.installDependencies({ worktreePath: input.worktreePath })
    return { worktreePath: input.worktreePath }
  }
}
