import type {
  ChangeRequest,
  MilestoneTicketGroup,
  MilestoneTicketItem,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type {
  PlannedDeliverable,
  PlannedMilestone,
} from '@software-factory/planning-published-language'

function isDelivered(item: MilestoneTicketItem): boolean {
  return (
    item.ticket?.state === 'closed' ||
    item.changeRequests.some((changeRequest) => changeRequest.state === 'merged')
  )
}

/**
 * @riviere-role value-object
 * One milestone of the delivery plan beside the tickets and change requests of its deliverables.
 */
export class MilestoneTickets {
  declare private readonly brand: 'MilestoneTickets'

  private constructor(
    private readonly milestone: PlannedMilestone,
    private readonly tickets: readonly TrackedTicket[],
    private readonly changeRequests: readonly ChangeRequest[],
  ) {}

  static fromPlannedMilestone(input: {
    readonly milestone: PlannedMilestone
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  }): MilestoneTickets {
    return new MilestoneTickets(input.milestone, input.tickets, input.changeRequests)
  }

  toSnapshot(): MilestoneTicketGroup {
    const deliverables = this.milestone.deliverables.map((deliverable) => this.itemOf(deliverable))
    return {
      code: this.milestone.code,
      title: this.milestone.title,
      deliverables,
      mergedCount: deliverables.filter(isDelivered).length,
      totalCount: deliverables.length,
    }
  }

  private itemOf(deliverable: PlannedDeliverable): MilestoneTicketItem {
    const { code, title, issueNumber } = deliverable
    if (issueNumber === undefined) {
      return { code, title, changeRequests: [] }
    }
    const ticket = this.tickets.find((candidate) => candidate.number === issueNumber)
    return {
      code,
      title,
      ticketNumber: issueNumber,
      ...(ticket === undefined ? {} : { ticket }),
      changeRequests: this.changeRequests.filter((changeRequest) =>
        changeRequest.linkedTicketNumbers.includes(issueNumber),
      ),
    }
  }
}
