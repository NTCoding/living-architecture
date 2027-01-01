import { z } from 'zod'

/** CodeRabbit gives the commit a check too, but the run waits for its review in another step. */
const CHECK_OF_CODERABBIT = 'CodeRabbit'

const CHECKS_SCHEMA = z.object({
  hasConflicts: z.boolean(),
  checks: z.array(
    z.object({
      name: z.string().min(1),
      state: z.enum(['running', 'passed', 'failed']),
      url: z.string(),
    }),
  ),
})

type PullRequestCheck = z.infer<typeof CHECKS_SCHEMA>['checks'][number]

/**
 * The checks that GitHub runs on the newest commit of a pull request.
 *
 * @riviere-role value-object
 */
export class PullRequestChecks {
  declare private readonly brand: 'PullRequestChecks'

  private constructor(
    private readonly checks: readonly PullRequestCheck[],
    private readonly conflicts: boolean,
  ) {}

  static parse(value: unknown): PullRequestChecks {
    const { checks, hasConflicts } = CHECKS_SCHEMA.parse(value)
    return new PullRequestChecks(
      checks.filter(({ name }) => name !== CHECK_OF_CODERABBIT),
      hasConflicts,
    )
  }

  /** GitHub doesn't run every check of a pull request with conflicts. */
  haveConflicts(): boolean {
    return this.conflicts
  }

  /** Whether GitHub hasn't started any check yet. */
  isEmpty(): boolean {
    return this.checks.length === 0
  }

  haveFinished(): boolean {
    return !this.isEmpty() && this.running().length === 0
  }

  /** A check can start another one when it ends, so the same checks have to be there twice. */
  areTheSameAs(other: PullRequestChecks): boolean {
    return this.identity() === other.identity()
  }

  running(): readonly string[] {
    return this.namesOf('running')
  }

  failed(): readonly { readonly name: string; readonly url: string }[] {
    return this.checks
      .filter(({ state }) => state === 'failed')
      .map(({ name, url }) => ({ name, url }))
  }

  private namesOf(state: PullRequestCheck['state']): readonly string[] {
    return this.checks.filter((check) => check.state === state).map(({ name }) => name)
  }

  private identity(): string {
    return JSON.stringify(
      this.checks
        .map(({ name, state, url }) => [name, state, url].join(' '))
        .sort((one, other) => one.localeCompare(other)),
    )
  }
}
