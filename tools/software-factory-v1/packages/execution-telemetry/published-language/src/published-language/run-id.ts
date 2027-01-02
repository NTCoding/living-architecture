const IMPLEMENTATION_RUN_PATTERN = /^issue-(?<number>\d+)(?:-\d+)?$/
const PULL_REQUEST_RUN_PATTERN = /^pull-request-(?<number>\d+)(?:-\d+)?$/

/** @riviere-role domain-error */
export class InvalidRunIdError extends Error {
  constructor(raw: string) {
    super(`Invalid execution run id '${raw}'. Expected a non-empty identifier.`)
    this.name = 'InvalidRunIdError'
  }
}

/** @riviere-role value-object */
export class RunId {
  declare private readonly brand: 'RunId'

  private constructor(readonly value: string) {}

  static parse(raw: string): RunId {
    const trimmed = raw.trim()
    if (trimmed.length === 0) {
      throw new InvalidRunIdError(raw)
    }
    return new RunId(trimmed)
  }

  /** The issue that an implementation run builds. */
  issueNumber(): number | undefined {
    return this.numberIn(IMPLEMENTATION_RUN_PATTERN)
  }

  /** The pull request that a run reviews or changes, when it wasn't started for an issue. */
  pullRequestNumber(): number | undefined {
    return this.numberIn(PULL_REQUEST_RUN_PATTERN)
  }

  toString(): string {
    return this.value
  }

  private numberIn(pattern: RegExp): number | undefined {
    const digits = pattern.exec(this.value)?.groups?.['number']
    return digits === undefined ? undefined : Number(digits)
  }
}
