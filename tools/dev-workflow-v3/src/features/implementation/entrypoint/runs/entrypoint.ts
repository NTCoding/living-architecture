import { Command } from 'commander'
import type { ListRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/list-runs'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { formatRuns } from './format-runs'

/** @riviere-role cli-entrypoint-dependencies */
export interface RunsEntrypointDependencies {
  readonly listRuns: Pick<ListRuns, 'execute'>
  readonly formatRuns: typeof formatRuns
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createRunsCommand(dependencies: RunsEntrypointDependencies): Command {
  return new Command('runs').description('list every run with its status').action(async () => {
    const all = await dependencies.listRuns.execute({ onlyWaiting: false })
    dependencies.writeTextOutput(dependencies.formatRuns(all))
  })
}
