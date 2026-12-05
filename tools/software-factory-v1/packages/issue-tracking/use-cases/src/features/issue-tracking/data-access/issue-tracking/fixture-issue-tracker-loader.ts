import {
  createCanonicalIssueFixtures,
  type IssueTrackerFixtureSeed,
} from './canonical-issue-fixtures'
import type {
  ChangeRequestsSnapshot,
  TrackedTicketsSnapshot,
} from '../../queries/issue-tracker-snapshot'

/** @riviere-role query-model-loader */
export class FixtureIssueTrackerLoader {
  constructor(private readonly seed: IssueTrackerFixtureSeed = createCanonicalIssueFixtures()) {}

  async loadTicketsByMilestone(milestoneName: string): Promise<TrackedTicketsSnapshot> {
    return {
      tickets: this.seed.tickets.filter((ticket) => ticket.milestoneTitle === milestoneName),
    }
  }

  async loadTicketsByNumbers(numbers: readonly number[]): Promise<TrackedTicketsSnapshot> {
    const wanted = new Set(numbers)
    return {
      tickets: this.seed.tickets.filter((ticket) => wanted.has(ticket.number)),
    }
  }

  async loadOpenChangeRequests(): Promise<ChangeRequestsSnapshot> {
    return {
      changeRequests: this.seed.changeRequests.filter((cr) => cr.state === 'open'),
    }
  }

  async loadChangeRequestsForTickets(numbers: readonly number[]): Promise<ChangeRequestsSnapshot> {
    const wanted = new Set(numbers)
    return {
      changeRequests: this.seed.changeRequests.filter((cr) =>
        cr.linkedTicketNumbers.some((issueNumber) => wanted.has(issueNumber)),
      ),
    }
  }
}
