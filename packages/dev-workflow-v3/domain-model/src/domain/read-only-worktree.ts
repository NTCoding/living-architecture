/** @riviere-role domain-error */
export class ReadingAgentChangedWorktree extends Error {
  constructor(agentId: string, worktreePath: string) {
    super(
      `The ${agentId} may only read, but the worktree ${worktreePath} changed while it worked. Look at the changes and undo them.`,
    )
    this.name = 'ReadingAgentChangedWorktree'
  }
}

/**
 * A worktree that an agent may only read, with the state that the agent has to leave it in.
 *
 * @riviere-role value-object
 */
export class ReadOnlyWorktree {
  declare private readonly brand: 'ReadOnlyWorktree'

  private constructor(
    private readonly path: string,
    private readonly state: string,
  ) {}

  /** The state is any text that differs when the commit or a file of the worktree differs. */
  static from(path: string, state: string): ReadOnlyWorktree {
    return new ReadOnlyWorktree(path, state)
  }

  isUnchanged(state: string): boolean {
    return state === this.state
  }

  requireUnchanged(state: string, agentId: string): void {
    if (!this.isUnchanged(state)) throw new ReadingAgentChangedWorktree(agentId, this.path)
  }
}
