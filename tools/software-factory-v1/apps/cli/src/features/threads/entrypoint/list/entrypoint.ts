import type { ListCommentThreads } from '@software-factory/planning-use-cases'
import { Command } from 'commander'
import { FactoryPlanUsageError } from '../../../../infra/cli/presentation/factory-plan-errors'
import { formatThreadLines } from '../../../../infra/cli/presentation/comment-thread-output'
import { parseThreadStatusOption } from './thread-status-option'

interface ThreadsListOptions {
  readonly epic?: string
  readonly status?: string
}

/** @riviere-role cli-entrypoint-dependencies */
export interface CreateThreadsListCommandEntrypointDependencies {
  readonly listCommentThreads: ListCommentThreads
  readonly formatThreadLines: typeof formatThreadLines
  readonly parseThreadStatusOption: typeof parseThreadStatusOption
}

/** @riviere-role cli-entrypoint */
export function createThreadsListCommand(
  dependencies: CreateThreadsListCommandEntrypointDependencies,
): Command {
  return new Command('list')
    .description('List the planning comment threads of every epic, or of one epic')
    .option('--epic <slug>', 'only threads of this epic')
    .option('--status <status>', 'only threads with this status: open or resolved')
    .action(async (options: ThreadsListOptions) => {
      const statusOption = dependencies.parseThreadStatusOption(options)
      if (!statusOption.success) {
        throw new FactoryPlanUsageError(statusOption.message)
      }
      const threads = await dependencies.listCommentThreads.execute({
        ...(options.epic === undefined ? {} : { epicSlug: options.epic }),
        ...(statusOption.status === undefined ? {} : { status: statusOption.status }),
      })
      console.log(dependencies.formatThreadLines(threads.threads))
    })
}
