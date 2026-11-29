import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/**
 * @riviere-role domain-port
 * @riviere-role-justification Read-only external boundary for fetching GitHub issues and pull requests without coupling domain logic to gh CLI or fixtures.
 */
export interface IssueTrackerPort {
  listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]>
  listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]>
  listOpenChangeRequests(): Promise<readonly ChangeRequest[]>
  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]>
}
