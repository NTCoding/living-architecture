import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { BoardSourcePort } from '@software-factory/kanban-boards-domain-model'
import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role domain-port-adapter */
export class SnapshotBoardSourceAdapter implements BoardSourcePort {
  constructor(private readonly readers: BoardSourcePort) {}

  listEpicSummaries(): Promise<readonly EpicSummary[]> {
    return this.readers.listEpicSummaries()
  }

  listExecutionRuns(): Promise<readonly ExecutionRunSummary[]> {
    return this.readers.listExecutionRuns()
  }

  listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    return this.readers.listTicketsByNumbers(numbers)
  }

  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]> {
    return this.readers.listChangeRequestsForTickets(numbers)
  }
}
