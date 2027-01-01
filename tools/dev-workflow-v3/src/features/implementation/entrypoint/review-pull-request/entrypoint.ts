import { Command } from 'commander'
import type { StartRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/start-run'
import type { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'

interface ReviewPullRequestOptions {
  readonly model: string
  readonly observerModel: string
  readonly thinking: string
  readonly reviewers?: string
  readonly input: boolean
}

/** @riviere-role cli-entrypoint-dependencies */
export interface ReviewPullRequestEntrypointDependencies {
  readonly startRun: Pick<StartRun, 'execute'>
  readonly formatFollowedRun: typeof formatFollowedRun
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createReviewPullRequestCommand(
  dependencies: ReviewPullRequestEntrypointDependencies,
): Command {
  return new Command('review-pull-request')
    .description('review any pull request once and post the findings on it')
    .argument('<pull-request>', 'the number of the pull request')
    .requiredOption('--model <model>', 'the model that every reviewer uses')
    .requiredOption('--observer-model <model>', 'the model that observes the memory of the agents')
    .requiredOption('--thinking <level>', 'off, low, medium or high')
    .option('--reviewers <names>', 'comma-separated reviewers to run instead of all of them')
    .option('--no-input', 'never wait for an answer in this terminal')
    .action(async (pullRequest: string, options: ReviewPullRequestOptions) => {
      const run = await dependencies.startRun.execute({
        workflow: 'review-pull-request',
        number: pullRequest,
        model: options.model,
        observerModel: options.observerModel,
        thinking: options.thinking,
        reviewers: options.reviewers?.split(','),
        approvals: { plan: false, fixes: true },
        interactive: options.input,
      })
      dependencies.writeTextOutput(dependencies.formatFollowedRun(run))
    })
}
