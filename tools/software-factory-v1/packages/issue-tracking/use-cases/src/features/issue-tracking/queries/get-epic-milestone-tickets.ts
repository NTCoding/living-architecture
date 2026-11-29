import {
  parseDeliveryMilestones,
  type IssueTrackerPort,
} from '@software-factory/issue-tracking-domain-model'
import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
  type IssueTrackerAvailability,
  type MilestoneTicketGroup,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/** @riviere-role query-model-use-case-input */
export interface GetEpicMilestoneTicketsInput {
  readonly epicSlug: string
  readonly deliveryMarkdown: string
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
}

/** @riviere-role query-model */
export interface EpicMilestoneTicketsQueryModel {
  readonly epicSlug: string
  readonly availability: IssueTrackerAvailability
  readonly milestones: readonly MilestoneTicketGroup[]
  readonly unassignedTickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-use-case */
export class GetEpicMilestoneTickets {
  constructor(private readonly tracker: IssueTrackerPort) {}

  async execute(input: GetEpicMilestoneTicketsInput): Promise<EpicMilestoneTicketsQueryModel> {
    try {
      const tickets = await (input.githubMilestone === undefined
        ? this.tracker.listTicketsByNumbers(input.githubIssueNumbers)
        : this.tracker.listTicketsByMilestone(input.githubMilestone))
      const allIssueNumbers = Array.from(
        new Set([...input.githubIssueNumbers, ...tickets.map((ticket) => ticket.number)]),
      )
      const changeRequests = await this.tracker.listChangeRequestsForTickets(allIssueNumbers)
      const milestones = parseDeliveryMilestones({
        deliveryMarkdown: input.deliveryMarkdown,
        tickets,
        changeRequests,
      })
      const assignedNumbers = new Set(
        milestones.flatMap((group) =>
          group.deliverables.flatMap((item) =>
            item.ticketNumber === undefined ? [] : [item.ticketNumber],
          ),
        ),
      )
      const unassignedTickets = tickets.filter((ticket) => !assignedNumbers.has(ticket.number))
      return {
        epicSlug: input.epicSlug,
        availability: { status: 'available' },
        milestones,
        unassignedTickets,
        changeRequests,
      }
    } catch (error) {
      if (error instanceof IssueTrackerUnavailableError) {
        return {
          epicSlug: input.epicSlug,
          availability: { status: 'unavailable', reason: error.message },
          milestones: parseDeliveryMilestones({
            deliveryMarkdown: input.deliveryMarkdown,
            tickets: [],
            changeRequests: [],
          }),
          unassignedTickets: [],
          changeRequests: [],
        }
      }
      throw error
    }
  }
}
