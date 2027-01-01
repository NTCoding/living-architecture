import type { UsableModelsLoader } from '../data-access/models/usable-models-loader'
import type { UsableModels } from './usable-models'

/** @riviere-role query-model-use-case-input */
export interface ListModelsInput {
  /** The environment variables that have a value, because a key for a provider is one of them. */
  readonly filledVariables: readonly string[]
}

/** @riviere-role query-model-use-case */
export class ListModels {
  constructor(private readonly models: UsableModelsLoader) {}

  execute(input: ListModelsInput): UsableModels {
    return this.models.load(input.filledVariables)
  }
}
