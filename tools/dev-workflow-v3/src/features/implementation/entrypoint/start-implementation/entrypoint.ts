import { Command } from 'commander'
import type { StartRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/start-run'
import type { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'

interface StartImplementationOptions {
  readonly model: string
  readonly observerModel: string
  readonly thinking: string
  readonly reviewers?: string
  readonly planApproval: boolean
  readonly fixApproval: boolean
  readonly input: boolean
}

/** @riviere-role cli-entrypoint-dependencies */
export interface StartImplementationEntrypointDependencies {
  readonly startRun: Pick<StartRun, 'execute'>
  readonly formatFollowedRun: typeof formatFollowedRun
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createStartImplementationCommand(
  dependencies: StartImplementationEntrypointDependencies,
): Command {
  return new Command('start-implementation')
    .description('implement an issue and follow the run until it ends or needs your reply')
    .argument('<issue>', 'the number of the issue')
    .requiredOption('--model <model>', 'the model that every agent in this run uses')
    .requiredOption('--observer-model <model>', 'the model that observes the memory of the agents')
    .requiredOption('--thinking <level>', 'off, low, medium or high')
    .option('--reviewers <names>', 'comma-separated reviewers to run instead of all of them')
    .option('--no-plan-approval', 'start the code without your approval of the plan')
    .option('--no-fix-approval', 'fix what a review finds without your approval')
    .option('--no-input', 'never wait for an answer in this terminal')
    .action(async (issue: string, options: StartImplementationOptions) => {
      const run = await dependencies.startRun.execute({
        workflow: 'start-implementation',
        number: issue,
        model: options.model,
        observerModel: options.observerModel,
        thinking: options.thinking,
        reviewers: options.reviewers?.split(','),
        approvals: { plan: options.planApproval, fixes: options.fixApproval },
        interactive: options.input,
      })
      dependencies.writeTextOutput(dependencies.formatFollowedRun(run))
    })
}
