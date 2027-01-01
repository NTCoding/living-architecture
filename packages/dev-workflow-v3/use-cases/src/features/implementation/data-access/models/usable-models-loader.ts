import { listMastraProviders } from '../../../../infra/external-clients/mastra/mastra-provider'
import { UsableModels } from '../../queries/usable-models'

/** @riviere-role query-model-loader */
export class UsableModelsLoader {
  load(filledVariables: readonly string[]): UsableModels {
    return UsableModels.from(listMastraProviders(), (variable) =>
      filledVariables.includes(variable),
    )
  }
}
