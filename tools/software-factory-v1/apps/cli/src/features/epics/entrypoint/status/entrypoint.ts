import type { ListEpics } from '@software-factory/planning-use-cases'
import { Command } from 'commander'
import { formatEpicStatusLines } from '../../../../infra/cli/presentation/planning-output'

/** @riviere-role cli-entrypoint-dependencies */
export interface CreateEpicsStatusCommandEntrypointDependencies {
  readonly listEpics: ListEpics
  readonly formatEpicStatusLines: typeof formatEpicStatusLines
}

/** @riviere-role cli-entrypoint */
export function createEpicsStatusCommand(
  dependencies: CreateEpicsStatusCommandEntrypointDependencies,
): Command {
  return new Command('status')
    .description('Show every epic with its stage, archive state, and open planning work')
    .action(async () => {
      const result = await dependencies.listEpics.execute({})
      console.log(dependencies.formatEpicStatusLines(result.epics))
    })
}
