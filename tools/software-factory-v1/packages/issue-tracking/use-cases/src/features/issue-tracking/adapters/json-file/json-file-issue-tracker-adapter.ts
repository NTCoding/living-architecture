import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { readIssueFixturesFile } from '../../../../infra/external-clients/issue-fixtures/json-file-issue-store'

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification Reads sandbox ticket and change-request state from a mutable JSON file so mock-agent ticket creation appears live without restarting the BFF.
 */
export class JsonFileIssueTrackerAdapter implements IssueTrackerPort {
  constructor(private readonly filePath: string) {}

  async listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]> {
    return readIssueFixturesFile(this.filePath).tickets.filter(
      (ticket) => ticket.milestoneTitle === milestoneName,
    )
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    const wanted = new Set(numbers)
    return readIssueFixturesFile(this.filePath).tickets.filter((ticket) => wanted.has(ticket.number))
  }

  async listOpenChangeRequests(): Promise<readonly ChangeRequest[]> {
    return readIssueFixturesFile(this.filePath).changeRequests.filter((cr) => cr.state === 'open')
  }

  async listChangeRequestsForTickets(
    numbers: readonly number[],
  ): Promise<readonly ChangeRequest[]> {
    const wanted = new Set(numbers)
    return readIssueFixturesFile(this.filePath).changeRequests.filter((cr) =>
      cr.linkedTicketNumbers.some((issueNumber) => wanted.has(issueNumber)),
    )
  }
}
