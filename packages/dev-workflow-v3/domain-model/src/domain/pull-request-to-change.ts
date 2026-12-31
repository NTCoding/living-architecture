import { z } from 'zod'

const PULL_REQUEST_SCHEMA = z.object({
  number: z.number().int().positive(),
  isOpen: z.boolean(),
  isFromFork: z.boolean(),
})

type PullRequestFacts = z.infer<typeof PULL_REQUEST_SCHEMA>

/** @riviere-role domain-error */
export class CannotWorkOnPullRequest extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'CannotWorkOnPullRequest'
  }
}

/**
 * A pull request whose feedback the factory has to address with new commits on its branch.
 *
 * @riviere-role value-object
 */
export class PullRequestToChange {
  declare private readonly brand: 'PullRequestToChange'

  private constructor(private readonly facts: PullRequestFacts) {}

  static parse(value: unknown): PullRequestToChange {
    return new PullRequestToChange(PULL_REQUEST_SCHEMA.parse(value))
  }

  /** Why the factory can't change this pull request, or null when it can. */
  refusal(): string | null {
    const pullRequest = `The pull request ${String(this.facts.number)}`
    if (!this.facts.isOpen) return `${pullRequest} isn't open.`
    if (this.facts.isFromFork) {
      return `${pullRequest} comes from a fork. The factory can only push to the branches of this repository.`
    }
    return null
  }

  requireChangeable(): void {
    const refusal = this.refusal()
    if (refusal !== null) throw new CannotWorkOnPullRequest(refusal)
  }
}
