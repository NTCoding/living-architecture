import type {
  DeliveryTicketCreationPort,
  IssueTrackerPort,
} from '@software-factory/issue-tracking-domain-model'
import type {
  ChangeRequest,
  DeliveryTicketDraft,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import {
  readIssueFixturesFile,
  writeIssueFixturesFile,
} from '../../../../infra/external-clients/issue-fixtures/json-file-issue-store'

const SANDBOX_ISSUE_URL_PREFIX = 'https://github.com/living-architecture/living-architecture/issues'

function nextTicketNumber(tickets: readonly TrackedTicket[]): number {
  return Math.max(0, ...tickets.map((ticket) => ticket.number)) + 1
}

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification Reads and opens sandbox tickets in a mutable JSON file so mock-agent ticket creation appears live without restarting the BFF.
 */
export class JsonFileIssueTrackerAdapter implements IssueTrackerPort, DeliveryTicketCreationPort {
  constructor(private readonly filePath: string) {}

  async listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]> {
    return readIssueFixturesFile(this.filePath).tickets.filter(
      (ticket) => ticket.milestoneTitle === milestoneName,
    )
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    const wanted = new Set(numbers)
    return readIssueFixturesFile(this.filePath).tickets.filter((ticket) =>
      wanted.has(ticket.number),
    )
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

  async createDeliveryTicket(draft: DeliveryTicketDraft): Promise<TrackedTicket> {
    const seed = readIssueFixturesFile(this.filePath)
    const existing = seed.tickets.find(
      (ticket) => ticket.title === draft.title && ticket.milestoneTitle === draft.milestoneTitle,
    )
    if (existing !== undefined) {
      return existing
    }
    const number = nextTicketNumber(seed.tickets)
    const ticket: TrackedTicket = {
      number,
      title: draft.title,
      state: 'open',
      url: `${SANDBOX_ISSUE_URL_PREFIX}/${String(number)}`,
      milestoneTitle: draft.milestoneTitle,
      labels: draft.labels,
      updatedAt: draft.requestedAt,
    }
    writeIssueFixturesFile(this.filePath, {
      tickets: [...seed.tickets, ticket],
      changeRequests: seed.changeRequests,
    })
    return ticket
  }
}
