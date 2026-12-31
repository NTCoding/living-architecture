import { z } from 'zod'

const PULL_REQUEST_CHECKOUT_SCHEMA = z.object({
  branch: z.string().min(1),
  checkedOutAt: z.string().nullable(),
  clean: z.boolean(),
  ahead: z.number().int().nonnegative(),
})

type CheckoutFacts = z.infer<typeof PULL_REQUEST_CHECKOUT_SCHEMA>

/**
 * The person's own copy of the branch of a pull request, compared with the branch on GitHub. The
 * factory works in a worktree of its own, so this copy never stops it.
 *
 * @riviere-role value-object
 */
export class PullRequestCheckout {
  declare private readonly brand: 'PullRequestCheckout'

  private constructor(private readonly facts: CheckoutFacts) {}

  static parse(value: unknown): PullRequestCheckout {
    return new PullRequestCheckout(PULL_REQUEST_CHECKOUT_SCHEMA.parse(value))
  }

  /** What the person has and the run doesn't, or null when the run misses nothing. */
  notice(): string | null {
    const { branch, checkedOutAt, clean, ahead } = this.facts
    const missing = [
      ...(clean ? [] : [`the uncommitted changes at ${String(checkedOutAt)}`]),
      ...(ahead > 0 ? ["the local commits that aren't on GitHub"] : []),
    ]
    if (missing.length === 0) return null
    return `The run works on the branch ${branch} as it is on GitHub. It doesn't contain ${missing.join(' or ')}.`
  }
}
