import { Command } from 'commander'
import type { ReadPlan } from '@living-architecture/dev-workflow-v3-use-cases/queries/read-plan'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { formatPlan } from './format-plan'

/** @riviere-role cli-entrypoint-dependencies */
export interface ReadImplementersPlanEntrypointDependencies {
  readonly readPlan: Pick<ReadPlan, 'execute'>
  readonly formatPlan: typeof formatPlan
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createReadImplementersPlanCommand(
  dependencies: ReadImplementersPlanEntrypointDependencies,
): Command {
  return new Command('read-implementers-plan')
    .description('print the plan of the newest run for an issue')
    .argument('<issue>', 'the number of the issue')
    .action(async (issue: string) => {
      const plan = await dependencies.readPlan.execute({ issueNumber: issue })
      dependencies.writeTextOutput(dependencies.formatPlan(plan))
    })
}
