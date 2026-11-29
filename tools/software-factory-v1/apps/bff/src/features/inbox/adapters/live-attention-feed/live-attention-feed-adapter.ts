import type { AttentionFeedPort } from '@software-factory/inbox-domain-model'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type {
  ExecutionRunsQueryModel,
  ListExecutionRuns,
} from '@software-factory/execution-telemetry-use-cases'
import type {
  EpicWorkspaceLoader,
  ListCommentThreads,
  ListEpics,
} from '@software-factory/planning-use-cases'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification The inbox subdomain needs open threads, unread agent edits, execution runs, and open change requests through one read-only port, and the BFF is what joins them.
 */
export class LiveAttentionFeedAdapter implements AttentionFeedPort {
  constructor(
    private readonly listEpics: ListEpics,
    private readonly listCommentThreads: ListCommentThreads,
    private readonly epicWorkspaceLoader: EpicWorkspaceLoader,
    private readonly executionRuns: ListExecutionRuns,
    private readonly issueTracker: IssueTrackerPort,
  ) {}

  async listEpicSummaries(): Promise<readonly EpicSummary[]> {
    const result = await this.listEpics.execute({})
    return result.epics
  }

  async listExecutionRuns(): Promise<readonly ExecutionRunSummary[]> {
    const result: ExecutionRunsQueryModel = await this.executionRuns.execute({})
    return result.runs
  }

  async listOpenThreads(): Promise<readonly CommentThreadSnapshot[]> {
    const result = await this.listCommentThreads.execute({ status: 'open' })
    return result.threads
  }

  async listUnreadAgentEdits(): Promise<readonly AgentEditNoticeSnapshot[]> {
    const epics = await this.listEpicSummaries()
    const workspaces = await Promise.all(
      epics.map((epic) => this.epicWorkspaceLoader.load(epic.slug)),
    )
    return workspaces.flatMap((workspace) =>
      workspace.agentEdits.filter((notice) => !notice.acknowledged),
    )
  }

  listOpenChangeRequests(ticketNumbers: readonly number[]): Promise<readonly ChangeRequest[]> {
    return this.issueTracker.listChangeRequestsForTickets(ticketNumbers)
  }
}
