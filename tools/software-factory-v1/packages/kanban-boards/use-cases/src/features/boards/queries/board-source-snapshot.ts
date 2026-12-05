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

/** @riviere-role query-model */
export interface PlanningBoardSourceSnapshot {
  readonly epics: readonly EpicSummary[]
}

/** @riviere-role query-model */
export interface BoardSourceSnapshot {
  readonly epics: readonly EpicSummary[]
  readonly runs: readonly ExecutionRunSummary[]
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model */
export interface ExecutionBoardSourceSnapshot {
  readonly runs: readonly ExecutionRunSummary[]
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model */
export interface ShippedArchiveSourceSnapshot {
  readonly epics: readonly EpicSummary[]
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-value */
export interface PlanningBoardSourceReader {
  loadPlanningEpics(): Promise<PlanningBoardSourceSnapshot>
}

/** @riviere-role query-model-value */
export interface AllEpicsBoardSourceReader {
  loadBoardData(epicSlugs?: readonly string[]): Promise<BoardSourceSnapshot>
}

/** @riviere-role query-model-value */
export interface ExecutionBoardSourceReader {
  loadExecutionBoardData(epicSlug?: string): Promise<ExecutionBoardSourceSnapshot>
}

/** @riviere-role query-model-value */
export interface ShippedArchiveSourceReader {
  loadShippedArchiveData(): Promise<ShippedArchiveSourceSnapshot>
}
