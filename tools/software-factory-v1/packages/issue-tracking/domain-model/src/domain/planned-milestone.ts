import type {
  ChangeRequest,
  MilestoneTicketGroup,
  MilestoneTicketItem,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { PlannedDeliverable } from './planned-deliverable'

const MILESTONE_HEADING_PATTERN = /^### (M\d+)[:·-] (.+)$/

function isDelivered(item: MilestoneTicketItem): boolean {
  return (
    item.ticket?.state === 'closed' ||
    item.changeRequests.some((changeRequest) => changeRequest.state === 'merged')
  )
}

/** @riviere-role value-object */
export class PlannedMilestone {
  declare private readonly brand: 'PlannedMilestone'

  private constructor(
    private readonly code: string,
    private readonly title: string,
    private readonly deliverables: readonly PlannedDeliverable[],
  ) {}

  static fromHeading(line: string): PlannedMilestone | undefined {
    const heading = MILESTONE_HEADING_PATTERN.exec(line)
    if (heading === null) {
      return undefined
    }
    return new PlannedMilestone(String(heading[1]), String(heading[2]).trim(), [])
  }

  withPlanLine(line: string): PlannedMilestone {
    const deliverable = PlannedDeliverable.fromHeading(line)
    if (deliverable !== undefined) {
      return this.withDeliverables([...this.deliverables, deliverable])
    }
    return this.withDeliverables(
      this.deliverables.map((planned, position) =>
        position === this.deliverables.length - 1 ? planned.withIssueFrom(line) : planned,
      ),
    )
  }

  matchTickets(
    tickets: readonly TrackedTicket[],
    changeRequests: readonly ChangeRequest[],
  ): MilestoneTicketGroup {
    const deliverables = this.deliverables.map((deliverable) =>
      deliverable.matchTicket(tickets, changeRequests),
    )
    return {
      code: this.code,
      title: this.title,
      deliverables,
      mergedCount: deliverables.filter(isDelivered).length,
      totalCount: deliverables.length,
    }
  }

  unnumberedDeliverables(): readonly {
    readonly milestoneCode: string
    readonly code: string
    readonly title: string
  }[] {
    return this.deliverables
      .filter((deliverable) => !deliverable.hasTicket())
      .map((deliverable) => deliverable.toUnnumbered(this.code))
  }

  private withDeliverables(deliverables: readonly PlannedDeliverable[]): PlannedMilestone {
    return new PlannedMilestone(this.code, this.title, deliverables)
  }
}
