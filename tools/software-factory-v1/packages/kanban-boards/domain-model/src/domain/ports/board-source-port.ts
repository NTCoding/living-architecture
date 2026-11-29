import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'

/**
 * @riviere-role domain-port
 * @riviere-role-justification Narrow read-only boundary assembling board projections from planning, issue-tracking, and execution-telemetry published snapshots.
 */
export interface BoardSourcePort {
  listEpicSummaries(): Promise<readonly EpicSummary[]>
  listExecutionRuns(): Promise<readonly ExecutionRunSummary[]>
  listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]>
  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]>
}
