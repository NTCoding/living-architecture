import type { ExecutionTelemetryPort } from '@software-factory/execution-telemetry-domain-model'
import type { BoardSourcePort } from '@software-factory/kanban-boards-domain-model'
import type { ListEpics } from '@software-factory/planning-use-cases'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification The board query subdomain needs planning, issue tracking, and telemetry answers through one read-only port, and the BFF is what joins them.
 */
export class LiveBoardSourceAdapter implements BoardSourcePort {
  constructor(
    private readonly listEpics: ListEpics,
    private readonly telemetry: ExecutionTelemetryPort,
    private readonly issueTracker: IssueTrackerPort,
  ) {}

  async listEpicSummaries(): Promise<readonly EpicSummary[]> {
    const result = await this.listEpics.execute({})
    return result.epics
  }

  async listExecutionRuns(): Promise<readonly ExecutionRunSummary[]> {
    return this.telemetry.listRunSummaries()
  }

  listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    return this.issueTracker.listTicketsByNumbers(numbers)
  }

  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]> {
    return this.issueTracker.listChangeRequestsForTickets(numbers)
  }
}
