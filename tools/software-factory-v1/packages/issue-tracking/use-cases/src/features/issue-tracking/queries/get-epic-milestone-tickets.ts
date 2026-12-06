import { DeliveryPlan } from '@software-factory/issue-tracking-domain-model'
import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
  type DeliveryPlanPresence,
  type IssueTrackerAvailability,
  type MilestoneTicketGroup,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { IssueTrackerReader } from './issue-tracker-snapshot'

/** @riviere-role query-model-use-case-input */
export interface GetEpicMilestoneTicketsInput {
  readonly epicSlug: string
  readonly deliveryMarkdown?: string | undefined
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
}

/** @riviere-role query-model */
export interface EpicMilestoneTicketsQueryModel {
  readonly epicSlug: string
  readonly deliveryPlan: DeliveryPlanPresence
  readonly availability: IssueTrackerAvailability
  readonly milestones: readonly MilestoneTicketGroup[]
  readonly unassignedTickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-use-case */
export class GetEpicMilestoneTickets {
  constructor(private readonly tracker: IssueTrackerReader) {}

  async execute(input: GetEpicMilestoneTicketsInput): Promise<EpicMilestoneTicketsQueryModel> {
    try {
      const { tickets } = await (input.githubMilestone === undefined
        ? this.tracker.loadTicketsByNumbers(input.githubIssueNumbers)
        : this.tracker.loadTicketsByMilestone(input.githubMilestone))
      const allIssueNumbers = Array.from(
        new Set([...input.githubIssueNumbers, ...tickets.map((ticket) => ticket.number)]),
      )
      const { changeRequests } = await this.tracker.loadChangeRequestsForTickets(allIssueNumbers)
      const milestones =
        input.deliveryMarkdown === undefined
          ? []
          : DeliveryPlan.fromMarkdown(input.deliveryMarkdown).matchTickets({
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
        deliveryPlan: input.deliveryMarkdown === undefined ? 'missing' : 'present',
        availability: { status: 'available' },
        milestones,
        unassignedTickets,
        changeRequests,
      }
    } catch (error) {
      if (error instanceof IssueTrackerUnavailableError) {
        return {
          epicSlug: input.epicSlug,
          deliveryPlan: input.deliveryMarkdown === undefined ? 'missing' : 'present',
          availability: { status: 'unavailable', reason: error.message },
          milestones:
            input.deliveryMarkdown === undefined
              ? []
              : DeliveryPlan.fromMarkdown(input.deliveryMarkdown).matchTickets({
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
