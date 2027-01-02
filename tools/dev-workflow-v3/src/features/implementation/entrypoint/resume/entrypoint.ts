import { Command } from 'commander'
import type { ContinueRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/continue-run'
import type { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'
import type { ReplyOptions, parseReplyOptions } from './parse-reply-options'

interface ResumeOptions extends ReplyOptions {
  readonly input: boolean
  readonly seenRun?: string
  readonly seenVersion?: string
}

/** @riviere-role cli-entrypoint-dependencies */
export interface ResumeEntrypointDependencies {
  readonly continueRun: Pick<ContinueRun, 'execute'>
  readonly parseReplyOptions: typeof parseReplyOptions
  readonly formatFollowedRun: typeof formatFollowedRun
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createResumeCommand(dependencies: ResumeEntrypointDependencies): Command {
  return new Command('resume')
    .description('continue a run that needs your reply or whose process stopped')
    .argument('<number>', 'the number of the issue or the pull request')
    .option('--approve', 'approve the plan or the responses to the review')
    .option('--answer <text>', 'answer an agent, ask it something or tell it what to do')
    .option('--conversation <number>', 'the number of the conversation that the answer is for')
    .option('--skip', 'go on without what the run stopped for')
    .option('--seen-run <run>', "refuse the reply when this isn't the newest run")
    .option('--seen-version <version>', 'refuse the reply when the run waits for something newer')
    .option('--no-input', 'never wait for an answer in this terminal')
    .action(async (number: string, options: ResumeOptions) => {
      const run = await dependencies.continueRun.execute({
        number,
        reply: dependencies.parseReplyOptions(options),
        seen: { runId: options.seenRun ?? null, version: options.seenVersion ?? null },
        askFirst: false,
        interactive: options.input,
      })
      dependencies.writeTextOutput(dependencies.formatFollowedRun(run))
    })
}
