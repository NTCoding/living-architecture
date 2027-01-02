import { Command } from 'commander'
import type { ListRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-runs'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { formatWaitingRuns } from './format-waiting-runs'

/** @riviere-role cli-entrypoint-dependencies */
export interface StatusEntrypointDependencies {
  readonly listRuns: Pick<ListRuns, 'execute'>
  readonly formatWaitingRuns: typeof formatWaitingRuns
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createStatusCommand(dependencies: StatusEntrypointDependencies): Command {
  return new Command('status')
    .description('list the runs that need your reply or that stopped before they finished')
    .action(async () => {
      const waiting = await dependencies.listRuns.execute({ onlyWaiting: true })
      dependencies.writeTextOutput(dependencies.formatWaitingRuns(waiting))
    })
}
