import type {
  ChangeRequest,
  MilestoneTicketGroup,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { PlannedDeliverable } from './planned-deliverable'
import { PlannedMilestone } from './planned-milestone'

function readPlanLine(
  milestones: readonly PlannedMilestone[],
  line: string,
): readonly PlannedMilestone[] {
  const milestone = PlannedMilestone.fromHeading(line)
  if (milestone !== undefined) {
    return [...milestones, milestone]
  }
  return milestones.map((planned, position) =>
    position === milestones.length - 1 ? planned.withPlanLine(line) : planned,
  )
}

/** @riviere-role value-object */
export class DeliveryPlan {
  declare private readonly brand: 'DeliveryPlan'

  private constructor(
    private readonly rawMarkdown: string,
    private readonly milestones: readonly PlannedMilestone[],
  ) {}

  static fromMarkdown(markdown: string): DeliveryPlan {
    const noMilestones: readonly PlannedMilestone[] = []
    return new DeliveryPlan(
      markdown,
      markdown
        .split(/\r?\n/)
        .map((line) => line.trim())
        .reduce(readPlanLine, noMilestones),
    )
  }

  matchTickets(input: {
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  }): readonly MilestoneTicketGroup[] {
    return this.milestones.map((milestone) =>
      milestone.matchTickets(input.tickets, input.changeRequests),
    )
  }

  unnumberedDeliverables(): readonly {
    readonly milestoneCode: string
    readonly code: string
    readonly title: string
  }[] {
    return this.milestones.flatMap((milestone) => milestone.unnumberedDeliverables())
  }

  annotateDeliverablesWithIssueNumbers(
    issueNumberByDeliverableCode: ReadonlyMap<string, number>,
  ): string {
    return this.rawMarkdown
      .split('\n')
      .map((line) => {
        const deliverable = PlannedDeliverable.fromHeading(line)
        return deliverable === undefined
          ? line
          : deliverable.headingWithIssueNumber(issueNumberByDeliverableCode)
      })
      .join('\n')
  }
}
