import { Command } from 'commander'
import type { StartRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/start-run'
import type { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'

interface AddressFeedbackOptions {
  readonly model: string
  readonly observerModel: string
  readonly thinking: string
  readonly fixApproval: boolean
  readonly input: boolean
}

/** @riviere-role cli-entrypoint-dependencies */
export interface AddressFeedbackEntrypointDependencies {
  readonly startRun: Pick<StartRun, 'execute'>
  readonly formatFollowedRun: typeof formatFollowedRun
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createAddressFeedbackCommand(
  dependencies: AddressFeedbackEntrypointDependencies,
): Command {
  return new Command('address-feedback')
    .description('address the open feedback on any pull request and answer it')
    .argument('<pull-request>', 'the number of the pull request')
    .requiredOption('--model <model>', 'the model that the implementer uses')
    .requiredOption('--observer-model <model>', 'the model that observes the memory of the agents')
    .requiredOption('--thinking <level>', 'off, low, medium or high')
    .option('--no-fix-approval', 'fix the findings without your approval')
    .option('--no-input', 'never wait for an answer in this terminal')
    .action(async (pullRequest: string, options: AddressFeedbackOptions) => {
      const run = await dependencies.startRun.execute({
        workflow: 'address-pull-request-feedback',
        number: pullRequest,
        model: options.model,
        observerModel: options.observerModel,
        thinking: options.thinking,
        reviewers: undefined,
        approvals: { plan: false, fixes: options.fixApproval },
        interactive: options.input,
      })
      dependencies.writeTextOutput(dependencies.formatFollowedRun(run))
    })
}
