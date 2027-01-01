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
    .description('continue a run that waits for you or whose process stopped')
    .argument('<number>', 'the number of the issue or the pull request')
    .option('--approve', 'approve the plan or the responses to the feedback')
    .option('--changes <text>', 'say what has to change in the plan or in the responses')
    .option('--answer <text>', 'answer the question of an agent or tell a stopped agent what to do')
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
