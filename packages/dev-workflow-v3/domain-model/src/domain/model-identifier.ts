import { z } from 'zod'

const MODEL_IDENTIFIER_SCHEMA = z.string().regex(/^[^\s/]+\/\S+$/)

/** @riviere-role domain-error */
export class ModelWithoutProvider extends Error {
  constructor(value: string) {
    super(
      `"${value}" isn't a model of a provider. Write the provider first, such as anthropic/claude-sonnet-4-6.`,
    )
    this.name = 'ModelWithoutProvider'
  }
}

/**
 * A model together with the provider that runs it.
 *
 * @riviere-role value-object
 */
export class ModelIdentifier {
  declare private readonly brand: 'ModelIdentifier'

  private constructor(private readonly identifier: string) {}

  static parse(value: string): ModelIdentifier {
    const identifier = MODEL_IDENTIFIER_SCHEMA.safeParse(value)
    if (!identifier.success) throw new ModelWithoutProvider(value)
    return new ModelIdentifier(identifier.data)
  }

  value(): string {
    return this.identifier
  }
}
