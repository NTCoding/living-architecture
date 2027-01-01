import { Command } from 'commander'
import type { ContinueRun } from '@living-architecture/dev-workflow-v3-use-cases/commands/continue-run'
import type { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import type { writeTextOutput } from '../../../../infra/cli/presentation/write-text-output'

interface ChatOptions {
  readonly input: boolean
}

/** @riviere-role cli-entrypoint-dependencies */
export interface ChatEntrypointDependencies {
  readonly continueRun: Pick<ContinueRun, 'execute'>
  readonly formatFollowedRun: typeof formatFollowedRun
  readonly writeTextOutput: typeof writeTextOutput
}

/** @riviere-role cli-entrypoint */
export function createChatCommand(dependencies: ChatEntrypointDependencies): Command {
  return new Command('chat')
    .description('see what a run waits for and reply in this terminal')
    .argument('<number>', 'the number of the issue or the pull request')
    .option('--no-input', 'only show what the run waits for')
    .action(async (number: string, options: ChatOptions) => {
      const run = await dependencies.continueRun.execute({
        number,
        reply: null,
        seen: { runId: null, version: null },
        askFirst: true,
        interactive: options.input,
      })
      dependencies.writeTextOutput(dependencies.formatFollowedRun(run))
    })
}
