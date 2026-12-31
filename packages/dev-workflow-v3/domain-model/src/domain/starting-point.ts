import { z } from 'zod'

const DISTANCE_SCHEMA = z.object({
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
})

const TARGET_SCHEMA = z.object({
  branch: z.string().min(1),
  fromDefault: DISTANCE_SCHEMA.nullable(),
  checkedOutAt: z.string().nullable(),
  /** Whether an earlier try made this branch and its worktree and then never used them. */
  isUnused: z.boolean(),
})

const STARTING_POINT_SCHEMA = z.object({
  defaultBranch: z.string().min(1),
  checkout: z.object({
    clean: z.boolean(),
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
 * The branch that a run wants to work on and the checkout that it was started from, compared with
 * a default branch that was just fetched. The run works in its own worktree, so the state of the
 * checkout never stops it.
 *
 * @riviere-role value-object
 */
export class StartingPoint {
  declare private readonly brand: 'StartingPoint'

  private constructor(private readonly facts: StartingPointFacts) {}

  static parse(value: unknown): StartingPoint {
    return new StartingPoint(STARTING_POINT_SCHEMA.parse(value))
  }

  /** Why a run can't work on this branch, or null when it can. */
  refusal(): string | null {
    const { target, defaultBranch } = this.facts
    if (target.branch === defaultBranch) {
      return `The run can't work on the default branch ${defaultBranch}.`
    }
    if (target.isUnused) return null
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

  requireFreeBranch(): void {
    const refusal = this.refusal()
    if (refusal !== null) throw new CannotStartFromHere(refusal)
  }

  /** What the checkout has and the run doesn't, or null when the run misses nothing. */
  notice(): string | null {
    const { checkout, defaultBranch } = this.facts
    const missing = [
      ...(checkout.clean ? [] : ['the uncommitted changes in this checkout']),
      ...(checkout.fromDefault.ahead > 0 ? ['the commits that only this checkout has'] : []),
    ]
    if (missing.length === 0) return null
    return `The run starts from origin/${defaultBranch}. It doesn't contain ${missing.join(' or ')}.`
  }
}
