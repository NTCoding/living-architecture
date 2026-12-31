import {
  ExecutionTelemetryLoader,
  ListExecutionRuns,
  type RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import { AttentionFeedLoader, GetInbox } from '@software-factory/inbox-use-cases'
import type { GitHubCliIssueTrackerLoader } from '@software-factory/issue-tracking-use-cases'
import type {
  EpicWorkspaceLoader,
  ListCommentThreads,
  ListEpics,
} from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { okResponse, unexpectedErrorResponse } from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface InboxEntrypointInput {
  readonly listEpics: ListEpics
  readonly listCommentThreads: ListCommentThreads
  readonly epicWorkspaceLoader: EpicWorkspaceLoader
  readonly telemetry: RecordedRunLoader
  readonly issueTracker: GitHubCliIssueTrackerLoader
}

/** @riviere-role http-entrypoint */
export function createInboxEntrypoint(
  input: InboxEntrypointInput,
): (context: Context) => Promise<Response> {
  const listExecutionRuns = new ListExecutionRuns(
    new ExecutionTelemetryLoader({
      listRunSummaries: async () => (await input.telemetry.loadRunSummaries()).runs,
      attribution: {
        listEpics: async () => (await input.listEpics.execute({})).epics,
        listTicketsByNumbers: async (numbers) =>
          (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      },
    }),
  )
  const getInbox = new GetInbox(
    new AttentionFeedLoader({
      listEpicSummaries: async () => (await input.listEpics.execute({})).epics,
      listExecutionRuns: async () => (await listExecutionRuns.execute({})).runs,
      listOpenThreads: async () =>
        (await input.listCommentThreads.execute({ status: 'open' })).threads,
      listUnreadAgentEdits: async () => {
        const epics = await input.listEpics.execute({})
        const workspaces = await Promise.all(
          epics.epics.map((epic) => input.epicWorkspaceLoader.load(epic.slug)),
        )
        return workspaces.flatMap((workspace) =>
          workspace.agentEdits.filter((notice) => !notice.acknowledged),
        )
      },
      listOpenChangeRequests: async (ticketNumbers) =>
        (await input.issueTracker.loadChangeRequestsForTickets(ticketNumbers)).changeRequests,
    }),
  )

  return async (context) => {
    try {
      const includeRead = context.req.query('includeRead')
      const result = await getInbox.execute(includeRead === 'false' ? { includeRead: false } : {})
      return okResponse(context, result.inbox)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}
