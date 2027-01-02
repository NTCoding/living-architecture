import { z } from 'zod'
import { ReviewCycleLimit } from './review-cycle-limit'

const NUMBER_SCHEMA = z.number().int().positive()

const WRITTEN_RUN_ID = /^(issue|pull-request)-([1-9]\d*)(?:-([1-9]\d*))?$/

/** @riviere-role domain-error */
export class InvalidRunId extends Error {
  constructor(value: string) {
    super(`A run id looks like issue-600, issue-600-2 or pull-request-600. Got ${value}.`)
    this.name = 'InvalidRunId'
  }
}

/**
 * The id of a run: the issue or the pull request it works on and which attempt it is.
 *
 * @riviere-role value-object
 */
export class RunId {
  declare private readonly brand: 'RunId'

  private constructor(
    private readonly subjectKind: 'issue' | 'pull-request',
    private readonly subjectNumber: number,
    private readonly attemptNumber: number,
  ) {}

  static fromAttempt(kind: 'issue' | 'pull-request', number: number, attempt: number): RunId {
    return new RunId(kind, NUMBER_SCHEMA.parse(number), NUMBER_SCHEMA.parse(attempt))
  }

  static parse(value: string): RunId {
    const id = RunId.parseIfKnown(value)
    if (id === null) throw new InvalidRunId(value)
    return id
  }

  /** The id, or null when the factory didn't give it. */
  static parseIfKnown(value: string): RunId | null {
    const [, kind, number, attempt] = WRITTEN_RUN_ID.exec(value) ?? []
    if (kind === undefined) return null
    return RunId.fromAttempt(
      kind === 'issue' ? 'issue' : 'pull-request',
      Number(number),
      attempt === undefined ? 1 : Number(attempt),
    )
  }

  /** The number of the issue or the pull request. */
  number(): number {
    return this.subjectNumber
  }

  attempt(): number {
    return this.attemptNumber
  }

  /** What every attempt has in common, so agents remember earlier attempts. */
  subject(): string {
    return `${this.subjectKind}-${String(this.subjectNumber)}`
  }

  value(): string {
    if (this.attemptNumber === 1) return this.subject()
    return `${this.subject()}-${String(this.attemptNumber)}`
  }

  ofReviewCycle(cycleNumber: number): string {
    return `${this.value()}-review-${String(cycleNumber)}`
  }

  /** The ids of every review cycle this run can have. */
  reviewCycles(): readonly string[] {
    return Array.from({ length: ReviewCycleLimit.singleton().lastCycle() }, (_, index) =>
      this.ofReviewCycle(index + 1),
    )
  }
}
