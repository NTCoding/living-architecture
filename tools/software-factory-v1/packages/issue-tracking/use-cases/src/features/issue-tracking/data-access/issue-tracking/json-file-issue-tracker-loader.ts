import { readIssueFixturesFile } from './json-file-issue-store'
import type {
  ChangeRequestsSnapshot,
  TrackedTicketsSnapshot,
} from '../../queries/issue-tracker-snapshot'

/** @riviere-role query-model-loader */
export class JsonFileIssueTrackerLoader {
  constructor(private readonly filePath: string) {}

  async loadTicketsByMilestone(milestoneName: string): Promise<TrackedTicketsSnapshot> {
    return {
      tickets: readIssueFixturesFile(this.filePath).tickets.filter(
        (ticket) => ticket.milestoneTitle === milestoneName,
      ),
    }
  }

  async loadTicketsByNumbers(numbers: readonly number[]): Promise<TrackedTicketsSnapshot> {
    const wanted = new Set(numbers)
    return {
      tickets: readIssueFixturesFile(this.filePath).tickets.filter((ticket) =>
        wanted.has(ticket.number),
      ),
    }
  }

  async loadOpenChangeRequests(): Promise<ChangeRequestsSnapshot> {
    return {
      changeRequests: readIssueFixturesFile(this.filePath).changeRequests.filter(
        (cr) => cr.state === 'open',
      ),
    }
  }

  async loadChangeRequestsForTickets(numbers: readonly number[]): Promise<ChangeRequestsSnapshot> {
    const wanted = new Set(numbers)
    return {
      changeRequests: readIssueFixturesFile(this.filePath).changeRequests.filter((cr) =>
        cr.linkedTicketNumbers.some((issueNumber) => wanted.has(issueNumber)),
      ),
    }
  }
}
