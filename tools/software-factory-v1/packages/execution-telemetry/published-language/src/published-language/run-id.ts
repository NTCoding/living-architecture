const IMPLEMENTATION_RUN_PATTERN = /^issue-(?<issueNumber>\d+)(?:-\d+)?$/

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

  issueNumber(): number | undefined {
    const digits = IMPLEMENTATION_RUN_PATTERN.exec(this.value)?.groups?.['issueNumber']
    return digits === undefined ? undefined : Number(digits)
  }

  toString(): string {
    return this.value
  }
}
