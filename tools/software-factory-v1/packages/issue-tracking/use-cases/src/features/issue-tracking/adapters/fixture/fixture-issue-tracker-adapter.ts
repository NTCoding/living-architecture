import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import {
  createCanonicalIssueFixtures,
  type IssueTrackerFixtureSeed,
} from '../../../../infra/external-clients/issue-fixtures/canonical-issue-fixtures'

/** @riviere-role domain-port-adapter */
export class FixtureIssueTrackerAdapter implements IssueTrackerPort {
  constructor(private readonly seed: IssueTrackerFixtureSeed = createCanonicalIssueFixtures()) {}

  async listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]> {
    return this.seed.tickets.filter((ticket) => ticket.milestoneTitle === milestoneName)
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    const wanted = new Set(numbers)
    return this.seed.tickets.filter((ticket) => wanted.has(ticket.number))
  }

  async listOpenChangeRequests(): Promise<readonly ChangeRequest[]> {
    return this.seed.changeRequests.filter((cr) => cr.state === 'open')
  }

  async listChangeRequestsForTickets(
    numbers: readonly number[],
  ): Promise<readonly ChangeRequest[]> {
    const wanted = new Set(numbers)
    return this.seed.changeRequests.filter((cr) =>
      cr.linkedTicketNumbers.some((issueNumber) => wanted.has(issueNumber)),
    )
  }
}
