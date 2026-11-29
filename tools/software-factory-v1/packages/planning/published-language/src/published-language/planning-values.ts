const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const CODE_PATTERN = /^EP-\d+$/

/** @riviere-role domain-error */
export class InvalidPlanningIdentifierError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidPlanningIdentifierError'
  }
}

/** @riviere-role value-object */
export class EpicSlug {
  declare private readonly brand: 'EpicSlug'

  private constructor(readonly value: string) {}

  static parse(raw: string): EpicSlug {
    const trimmed = raw.trim()
    if (!SLUG_PATTERN.test(trimmed)) {
      throw new InvalidPlanningIdentifierError(
        `Invalid epic slug '${raw}'. Expected lowercase kebab-case matching /^[a-z0-9]+(?:-[a-z0-9]+)*$/.`,
      )
    }
    return new EpicSlug(trimmed)
  }

  static fromTitle(title: string): EpicSlug {
    const normalized = title
      .trim()
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .split('-')
      .filter((segment) => segment.length > 0)
      .join('-')
    if (normalized.length === 0) {
      throw new InvalidPlanningIdentifierError(
        `Cannot derive an epic slug from empty title '${title}'.`,
      )
    }
    return new EpicSlug(normalized)
  }

  toString(): string {
    return this.value
  }
}

/** @riviere-role value-object */
export class EpicCode {
  declare private readonly brand: 'EpicCode'

  private constructor(readonly value: string) {}

  static parse(raw: string): EpicCode {
    const normalized = raw.trim().toUpperCase()
    if (!CODE_PATTERN.test(normalized)) {
      throw new InvalidPlanningIdentifierError(
        `Invalid epic code '${raw}'. Expected format EP-<number>.`,
      )
    }
    return new EpicCode(normalized)
  }

  static fromNumber(sequenceNumber: number): EpicCode {
    if (!Number.isInteger(sequenceNumber) || sequenceNumber <= 0) {
      throw new InvalidPlanningIdentifierError(
        `Epic code number must be a positive integer, received ${sequenceNumber}.`,
      )
    }
    return new EpicCode(`EP-${sequenceNumber}`)
  }

  toString(): string {
    return this.value
  }
}
