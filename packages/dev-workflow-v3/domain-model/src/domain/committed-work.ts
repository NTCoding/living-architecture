import { z } from 'zod'

const LINES_OF_STATUS = 20

const COMMITTED_WORK_SCHEMA = z.object({
  clean: z.boolean(),
  hasCommit: z.boolean(),
  status: z.string(),
})

type WorktreeFacts = z.infer<typeof COMMITTED_WORK_SCHEMA>

/**
 * What the worktree shows about the work, whatever the agent claims about it.
 *
 * @riviere-role value-object
 */
export class CommittedWork {
  declare private readonly brand: 'CommittedWork'

  private constructor(private readonly facts: WorktreeFacts) {}

  static parse(value: unknown): CommittedWork {
    return new CommittedWork(COMMITTED_WORK_SCHEMA.parse(value))
  }

  isFinished(): boolean {
    return this.facts.clean && this.facts.hasCommit
  }

  report(): string {
    return [
      this.facts.clean
        ? 'The worktree is clean.'
        : `The worktree still has changes that are not committed:\n${this.endOfStatus()}`,
      this.facts.hasCommit
        ? 'The branch has your commit.'
        : 'The branch has no commit of yours yet.',
    ].join('\n')
  }

  private endOfStatus(): string {
    return this.facts.status.split('\n').slice(-LINES_OF_STATUS).join('\n')
  }
}
