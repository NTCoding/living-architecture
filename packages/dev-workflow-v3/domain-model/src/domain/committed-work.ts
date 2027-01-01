import { z } from 'zod'

const LINES_OF_STATUS = 20

const COMMITTED_WORK_SCHEMA = z.object({
  clean: z.boolean(),
  hasCommit: z.boolean(),
  status: z.string(),
  /** Whether the agent claims that it changed something. */
  claimsChange: z.boolean().default(true),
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
    return this.facts.clean && (this.facts.hasCommit || !this.facts.claimsChange)
  }

  /** The lines that point an agent at work from before it started, or no lines without such work. */
  reminder(): readonly string[] {
    if (this.facts.clean && !this.facts.hasCommit) return []
    return [
      'The workspace already has work from an earlier try at this. Look at it with git status and git log first. Carry on from it and do not start again.',
      '',
    ]
  }

  report(): string {
    return [
      this.facts.clean
        ? 'The worktree is clean.'
        : `The worktree still has changes that are not committed:\n${this.endOfStatus()}`,
      this.reportOfCommit(),
    ].join('\n')
  }

  private reportOfCommit(): string {
    if (this.facts.hasCommit) return 'The branch has your commit.'
    return this.facts.claimsChange
      ? 'The branch has no commit of yours yet.'
      : 'The branch needs no commit, because you changed nothing.'
  }

  private endOfStatus(): string {
    return this.facts.status.split('\n').slice(-LINES_OF_STATUS).join('\n')
  }
}
