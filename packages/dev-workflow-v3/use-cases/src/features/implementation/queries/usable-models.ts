/**
 * The models that the factory has a key for, such as anthropic/claude-sonnet-4-6.
 *
 * @riviere-role query-model
 */
export class UsableModels {
  private constructor(readonly models: readonly string[]) {}

  static from(
    providers: readonly {
      readonly id: string
      readonly keyVariables: readonly string[]
      readonly models: readonly string[]
    }[],
    hasKey: (variable: string) => boolean,
  ): UsableModels {
    return new UsableModels(
      providers
        .filter(({ keyVariables }) => keyVariables.some((variable) => hasKey(variable)))
        .flatMap(({ id, models }) => models.map((model) => `${id}/${model}`))
        .sort((first, second) => first.localeCompare(second)),
    )
  }
}
