import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import type { TicketsToBuildSourceSnapshot } from '../../queries/tickets-to-build-source-snapshot'
import type { TicketsToBuildSources } from '../../queries/tickets-to-build-sources'

/** @riviere-role query-model-loader */
export class TicketsToBuildLoader {
  constructor(private readonly sources: TicketsToBuildSources) {}

  /** Loads the tickets of one epic, or the tickets of every epic and the tickets outside epics. */
  async load(epicSlug?: string): Promise<TicketsToBuildSourceSnapshot> {
    try {
      return await this.loadFromIssueTracker(epicSlug)
    } catch (error) {
      if (error instanceof IssueTrackerUnavailableError) {
        return {
          deliveryPlans: [],
          openTickets: [],
          changeRequests: [],
          issueTrackerUnavailableReason: error.message,
        }
      }
      throw error
    }
  }

  private async loadFromIssueTracker(epicSlug?: string): Promise<TicketsToBuildSourceSnapshot> {
    const [epics, allOpenTickets] = await Promise.all([
      this.sources.listEpicSummaries(),
      this.sources.listOpenTickets(),
    ])
    const epicsToBuild = epics
      .filter((epic) => epic.archiveState === 'active' && epic.stage === 'planning-complete')
      .filter((epic) => epicSlug === undefined || epic.slug === epicSlug)
      .toSorted((first, second) => first.code.localeCompare(second.code, 'en', { numeric: true }))
    const deliveryPlans = await Promise.all(
      epicsToBuild.map(async (epic) => ({
        epicSlug: epic.slug,
        epicCode: epic.code,
        epicTitle: epic.title,
        issueNumbers: epic.githubIssueNumbers,
        deliverables: await this.sources.listDeliverables(epic.slug),
      })),
    )
    const plannedNumbers = deliveryPlans.flatMap((plan) => [
      ...plan.issueNumbers,
      ...plan.deliverables.flatMap(({ issueNumber }) =>
        issueNumber === undefined ? [] : [issueNumber],
      ),
    ])
    const openTickets =
      epicSlug === undefined
        ? allOpenTickets
        : allOpenTickets.filter((ticket) => plannedNumbers.includes(ticket.number))
    return {
      deliveryPlans,
      openTickets,
      changeRequests: await this.sources.listChangeRequestsForTickets(
        openTickets.map((ticket) => ticket.number),
      ),
    }
  }
}
