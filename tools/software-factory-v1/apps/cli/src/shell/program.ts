import {
  CommentThreadListLoader,
  EpicListLoader,
  EpicRepository,
  ListCommentThreads,
  ListEpics,
  RecordAgentEdit,
  ReplyToCommentThread,
} from '@software-factory/planning-use-cases'
import {
  GitFilesystemPlanningStorageClient,
  resolveGitPrdArtifactsDirectory,
} from '@software-factory/planning-use-cases/node'
import { Command, CommanderError } from 'commander'
import { parseEditRecordOptions } from '../features/edits/entrypoint/record/edit-record-options'
import { createEpicsStatusCommand } from '../features/epics/entrypoint/status/entrypoint'
import { createEditRecordCommand } from '../features/edits/entrypoint/record/entrypoint'
import { parseThreadStatusOption } from '../features/threads/entrypoint/list/thread-status-option'
import { createThreadsListCommand } from '../features/threads/entrypoint/list/entrypoint'
import { parseThreadsReplyOptions } from '../features/threads/entrypoint/reply/threads-reply-options'
import { createThreadsReplyCommand } from '../features/threads/entrypoint/reply/entrypoint'
import { formatRecordedEditLine } from '../infra/cli/presentation/agent-edit-output'
import {
  formatRepliedThreadLine,
  formatThreadLines,
} from '../infra/cli/presentation/comment-thread-output'
import { formatEpicStatusLines } from '../infra/cli/presentation/epic-output'
import { reportFactoryPlanFailure } from '../infra/cli/presentation/factory-plan-errors'

/** @riviere-role main */
export function createFactoryPlanProgram(
  environment: Readonly<Record<string, string | undefined>>,
): Command {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: resolveGitPrdArtifactsDirectory(environment),
  })
  const epics = new EpicRepository(storage)
  const program = new Command('factory-plan')
    .description('Read and write Software Factory planning state without touching raw files')
    .exitOverride()
  const threads = new Command('threads').description('Comment threads on planning documents')
  threads.addCommand(
    createThreadsListCommand({
      listCommentThreads: new ListCommentThreads(new CommentThreadListLoader(storage)),
      formatThreadLines,
      parseThreadStatusOption,
    }),
  )
  threads.addCommand(
    createThreadsReplyCommand({
      replyToCommentThread: new ReplyToCommentThread(epics),
      formatRepliedThreadLine,
      parseThreadsReplyOptions,
    }),
  )
  const edit = new Command('edit').description('Notices about agent edits to planning documents')
  edit.addCommand(
    createEditRecordCommand({
      recordAgentEdit: new RecordAgentEdit(epics),
      formatRecordedEditLine,
      parseEditRecordOptions,
    }),
  )
  const epicsGroup = new Command('epics').description('The epics held in the planning artifacts')
  epicsGroup.addCommand(
    createEpicsStatusCommand({
      listEpics: new ListEpics(new EpicListLoader(storage)),
      formatEpicStatusLines,
    }),
  )
  program.addCommand(threads)
  program.addCommand(edit)
  program.addCommand(epicsGroup)
  return program
}

/** @riviere-role main */
export async function runFactoryPlan(
  environment: Readonly<Record<string, string | undefined>>,
  argv: readonly string[],
): Promise<number> {
  try {
    await createFactoryPlanProgram(environment).parseAsync([...argv], { from: 'user' })
    return 0
  } catch (error) {
    if (error instanceof CommanderError) {
      return error.exitCode
    }
    return reportFactoryPlanFailure(error)
  }
}
