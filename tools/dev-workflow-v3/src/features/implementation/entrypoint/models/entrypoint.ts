import { Command } from 'commander'
import type { ListModels } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-models'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { formatModels } from './format-models'

/** @riviere-role cli-entrypoint-dependencies */
export interface ModelsEntrypointDependencies {
  readonly listModels: Pick<ListModels, 'execute'>
  readonly formatModels: typeof formatModels
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createModelsCommand(dependencies: ModelsEntrypointDependencies): Command {
  return new Command('models')
    .description('list the models that the factory has a key for')
    .action(() => {
      const filledVariables = Object.entries(process.env)
        .filter(([, value]) => value !== undefined && value !== '')
        .map(([variable]) => variable)
      dependencies.writeTextOutput(
        dependencies.formatModels(dependencies.listModels.execute({ filledVariables })),
      )
    })
}
