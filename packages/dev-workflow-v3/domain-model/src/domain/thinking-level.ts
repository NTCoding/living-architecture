import { z } from 'zod'

const LEVEL_SCHEMA = z.enum(['off', 'low', 'medium', 'high'])

type Level = z.infer<typeof LEVEL_SCHEMA>

/** @riviere-role domain-error */
export class UnknownThinkingLevel extends Error {
  constructor(value: string) {
    super(`"${value}" isn't a thinking level. Use off, low, medium or high.`)
    this.name = 'UnknownThinkingLevel'
  }
}

/**
 * How much a model thinks before it answers.
 *
 * @riviere-role value-object
 */
export class ThinkingLevel {
  declare private readonly brand: 'ThinkingLevel'

  private constructor(private readonly level: Level) {}

  static parse(value: string): ThinkingLevel {
    const level = LEVEL_SCHEMA.safeParse(value)
    if (!level.success) throw new UnknownThinkingLevel(value)
    return new ThinkingLevel(level.data)
  }

  value(): Level {
    return this.level
  }
}
