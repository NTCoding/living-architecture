import { MilestoneTickets } from '@software-factory/issue-tracking-domain-model'
import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
  type DeliveryPlanPresence,
  type IssueTrackerAvailability,
  type MilestoneTicketGroup,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { PlannedMilestone } from '@software-factory/planning-published-language'
import type { GitHubCliIssueTrackerLoader } from '../data-access/issue-tracking/github-cli-issue-tracker-loader'

/** @riviere-role query-model-use-case-input */
export interface GetEpicMilestoneTicketsInput {
  readonly epicSlug: string
  /** The milestones of the epic's delivery plan, or nothing when the epic has no plan yet. */
  readonly plannedMilestones?: readonly PlannedMilestone[] | undefined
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
  constructor(private readonly tracker: GitHubCliIssueTrackerLoader) {}

  async execute(input: GetEpicMilestoneTicketsInput): Promise<EpicMilestoneTicketsQueryModel> {
    try {
      const { tickets } = await (input.githubMilestone === undefined
        ? this.tracker.loadTicketsByNumbers(input.githubIssueNumbers)
        : this.tracker.loadTicketsByMilestone(input.githubMilestone))
      const { changeRequests } = await this.tracker.loadChangeRequestsForTickets([
        ...new Set([...input.githubIssueNumbers, ...tickets.map((ticket) => ticket.number)]),
      ])
      return milestoneTicketsOf(input, {
        availability: { status: 'available' },
        tickets,
        changeRequests,
      })
    } catch (error) {
      if (error instanceof IssueTrackerUnavailableError) {
        return milestoneTicketsOf(input, {
          availability: { status: 'unavailable', reason: error.message },
          tickets: [],
          changeRequests: [],
        })
      }
      throw error
    }
  }
}

function milestoneTicketsOf(
  input: GetEpicMilestoneTicketsInput,
  tracked: {
    readonly availability: IssueTrackerAvailability
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  },
): EpicMilestoneTicketsQueryModel {
  const plannedMilestones = input.plannedMilestones ?? []
  const plannedNumbers = plannedMilestones
    .flatMap((milestone) => milestone.deliverables)
    .map((deliverable) => deliverable.issueNumber)
  return {
    epicSlug: input.epicSlug,
    deliveryPlan: input.plannedMilestones === undefined ? 'missing' : 'present',
    availability: tracked.availability,
    milestones: plannedMilestones.map((milestone) =>
      MilestoneTickets.fromPlannedMilestone({
        milestone,
        tickets: tracked.tickets,
        changeRequests: tracked.changeRequests,
      }).toSnapshot(),
    ),
    unassignedTickets: tracked.tickets.filter((ticket) => !plannedNumbers.includes(ticket.number)),
    changeRequests: tracked.changeRequests,
  }
}
