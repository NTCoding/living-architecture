import { z } from 'zod'

const DISTANCE_SCHEMA = z.object({
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
})

const TARGET_SCHEMA = z.object({
  branch: z.string().min(1),
  fromDefault: DISTANCE_SCHEMA.nullable(),
  checkedOutAt: z.string().nullable(),
})

const STARTING_POINT_SCHEMA = z.object({
  defaultBranch: z.string().min(1),
  checkout: z.object({
    clean: z.boolean(),
    branch: z.string().nullable(),
    fromDefault: DISTANCE_SCHEMA,
  }),
  target: TARGET_SCHEMA,
})

type StartingPointFacts = z.infer<typeof STARTING_POINT_SCHEMA>

/** @riviere-role domain-error */
export class CannotStartFromHere extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'CannotStartFromHere'
  }
}

/**
 * The checkout a run starts from and the branch it wants to work on, compared with a default
 * branch that was just fetched.
 *
 * @riviere-role value-object
 */
export class StartingPoint {
  declare private readonly brand: 'StartingPoint'

  private constructor(private readonly facts: StartingPointFacts) {}

  static parse(value: unknown): StartingPoint {
    return new StartingPoint(STARTING_POINT_SCHEMA.parse(value))
  }

  /** Why a run can't start from here, or null when it can. */
  refusal(): string | null {
    return this.refusalOfCheckout() ?? this.refusalOfTarget()
  }

  requireFresh(): void {
    const refusal = this.refusal()
    if (refusal !== null) throw new CannotStartFromHere(refusal)
  }

  private refusalOfCheckout(): string | null {
    const { checkout, defaultBranch } = this.facts
    if (!checkout.clean) {
      return 'This checkout has uncommitted changes. The run would start without them. Commit them or remove them. Then start again.'
    }
    if (checkout.branch === null) {
      return 'This checkout is on a detached HEAD. Check out a branch. Then start again.'
    }
    if (checkout.fromDefault.ahead > 0) {
      return `The branch ${checkout.branch} has commits that origin/${defaultBranch} doesn't have. The run would start without them. Merge them or switch to a branch without them. Then start again.`
    }
    return null
  }

  private refusalOfTarget(): string | null {
    const { target, defaultBranch } = this.facts
    if (target.branch === defaultBranch) {
      return `The run can't work on the default branch ${defaultBranch}.`
    }
    if (target.checkedOutAt !== null) {
      return `The branch ${target.branch} is already checked out at ${target.checkedOutAt}.`
    }
    if (target.fromDefault === null) return null
    const { ahead, behind } = target.fromDefault
    if (ahead > 0 && behind > 0) {
      return `The branch ${target.branch} already exists and it has diverged from origin/${defaultBranch}.`
    }
    if (ahead > 0) return `The branch ${target.branch} already exists with commits of its own.`
    if (behind > 0) {
      return `The branch ${target.branch} already exists and it is behind origin/${defaultBranch}.`
    }
    return null
  }
}
