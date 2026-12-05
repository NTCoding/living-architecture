import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/** @riviere-role query-model */
export interface TrackedTicketsSnapshot {
  readonly tickets: readonly TrackedTicket[]
}

/** @riviere-role query-model */
export interface ChangeRequestsSnapshot {
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-value */
export interface IssueTrackerReader {
  loadTicketsByMilestone(milestoneName: string): Promise<TrackedTicketsSnapshot>
  loadTicketsByNumbers(numbers: readonly number[]): Promise<TrackedTicketsSnapshot>
  loadOpenChangeRequests(): Promise<ChangeRequestsSnapshot>
  loadChangeRequestsForTickets(numbers: readonly number[]): Promise<ChangeRequestsSnapshot>
}
