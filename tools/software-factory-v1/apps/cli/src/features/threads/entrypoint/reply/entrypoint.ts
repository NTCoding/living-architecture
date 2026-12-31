import type { ReplyToCommentThread } from '@software-factory/planning-use-cases'
import { Command } from 'commander'
import { FactoryPlanUsageError } from '../../../../infra/cli/presentation/factory-plan-errors'
import { formatRepliedThreadLine } from '../../../../infra/cli/presentation/comment-thread-output'
import { parseThreadsReplyOptions } from './threads-reply-options'

interface ThreadsReplyOptions {
  readonly epic?: string
}

/** @riviere-role cli-entrypoint-dependencies */
export interface CreateThreadsReplyCommandEntrypointDependencies {
  readonly replyToCommentThread: ReplyToCommentThread
  readonly formatRepliedThreadLine: typeof formatRepliedThreadLine
  readonly parseThreadsReplyOptions: typeof parseThreadsReplyOptions
}

/** @riviere-role cli-entrypoint */
export function createThreadsReplyCommand(
  dependencies: CreateThreadsReplyCommandEntrypointDependencies,
): Command {
  return new Command('reply')
    .description('Reply to a planning comment thread as the agent')
    .argument('<threadId>', 'the thread to reply to')
    .argument('<message>', 'the words to add to the thread')
    .option('--epic <slug>', 'the epic that owns the thread')
    .action(async (threadId: string, message: string, options: ThreadsReplyOptions) => {
      const replyOptions = dependencies.parseThreadsReplyOptions(options)
      if (!replyOptions.success) {
        throw new FactoryPlanUsageError(replyOptions.message)
      }
      const result = await dependencies.replyToCommentThread.execute({
        epicSlug: replyOptions.epicSlug,
        threadId,
        author: 'agent',
        body: message,
      })
      console.log(dependencies.formatRepliedThreadLine(result.thread))
    })
}
