import { z } from 'zod'

const PULL_REQUEST_CHECKOUT_SCHEMA = z.object({
  pullRequestNumber: z.number().int().positive(),
  isOpen: z.boolean(),
  isFromFork: z.boolean(),
  branch: z.string().min(1),
  checkedOutAt: z.string().nullable(),
  clean: z.boolean(),
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
})

type CheckoutFacts = z.infer<typeof PULL_REQUEST_CHECKOUT_SCHEMA>

/** @riviere-role domain-error */
export class CannotWorkOnPullRequest extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'CannotWorkOnPullRequest'
  }
}

/**
 * The local copy of the branch of a pull request, compared with the branch on GitHub.
 *
 * @riviere-role value-object
 */
export class PullRequestCheckout {
  declare private readonly brand: 'PullRequestCheckout'

  private constructor(private readonly facts: CheckoutFacts) {}

  static parse(value: unknown): PullRequestCheckout {
    return new PullRequestCheckout(PULL_REQUEST_CHECKOUT_SCHEMA.parse(value))
  }

  /** Why the factory can't change this pull request, or null when it can. */
  refusal(): string | null {
    const { pullRequestNumber, branch, checkedOutAt } = this.facts
    if (!this.facts.isOpen) return `The pull request ${String(pullRequestNumber)} isn't open.`
    if (this.facts.isFromFork) {
      return `The pull request ${String(pullRequestNumber)} comes from a fork. The factory can't push to it.`
    }
    if (!this.facts.clean) {
      return `The branch ${branch} has uncommitted changes at ${String(checkedOutAt)}. Commit them or remove them. Then start again.`
    }
    if (this.facts.ahead > 0) {
      return `The local branch ${branch} has commits that aren't on GitHub. Push them or remove them. Then start again.`
    }
    if (this.facts.behind > 0 && checkedOutAt !== null) {
      return `The branch ${branch} at ${checkedOutAt} is behind GitHub. Pull it. Then start again.`
    }
    return null
  }

  requireUsable(): void {
    const refusal = this.refusal()
    if (refusal !== null) throw new CannotWorkOnPullRequest(refusal)
  }
}
