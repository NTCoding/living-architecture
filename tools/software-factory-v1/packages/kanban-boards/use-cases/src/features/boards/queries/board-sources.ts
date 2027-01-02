import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role query-model-value */
export interface BoardSources {
  listEpicSummaries(): Promise<readonly EpicSummary[]>
  listExecutionRuns(): Promise<readonly ExecutionRunSummary[]>
  listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]>
  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]>
  readonly resolveTicketsIndividually?: boolean | undefined
  readonly reportUnresolvedIssueNumbers?: ((lines: readonly string[]) => void) | undefined
}
