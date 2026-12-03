import {
  annotateDeliverableHeadingsWithIssueNumbers,
  parseDeliveryMilestones,
  type DeliveryTicketCreationPort,
} from '@software-factory/issue-tracking-domain-model'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'

/** @riviere-role command-use-case-input */
export interface CreateDeliveryPlanTicketsInput {
  readonly epicSlug: string
  readonly deliveryMarkdown: string
  readonly milestoneTitle: string
  readonly labels: readonly string[]
  readonly recordedIssueNumbers: readonly number[]
  readonly nowIso: string
}

/** @riviere-role command-use-case-result */
export interface CreateDeliveryPlanTicketsResult {
  readonly deliveryMarkdown: string
  readonly createdTickets: readonly TrackedTicket[]
  readonly githubIssueNumbers: readonly number[]
}

interface DeliverableToRaise {
  readonly milestoneCode: string
  readonly code: string
  readonly title: string
}

interface RaisedDeliverableTicket {
  readonly deliverableCode: string
  readonly ticket: TrackedTicket
}

function unnumberedDeliverables(deliveryMarkdown: string): readonly DeliverableToRaise[] {
  const milestones = parseDeliveryMilestones({
    deliveryMarkdown,
    tickets: [],
    changeRequests: [],
  })
  return milestones.flatMap((milestone) =>
    milestone.deliverables.flatMap((deliverable) =>
      deliverable.ticketNumber === undefined
        ? [{ milestoneCode: milestone.code, code: deliverable.code, title: deliverable.title }]
        : [],
    ),
  )
}

function ticketBody(epicSlug: string, deliverable: DeliverableToRaise): string {
  return [
    `Deliverable ${deliverable.code} of milestone ${deliverable.milestoneCode}.`,
    '',
    `Epic: ${epicSlug}`,
  ].join('\n')
}

/**
 * @riviere-role command-use-case
 * @riviere-role-justification Approving task creation has to leave one tracker issue behind each deliverable, so the delivery document keeps the numbers and a second run finds nothing left to open.
 */
export class CreateDeliveryPlanTickets {
  constructor(private readonly tickets: DeliveryTicketCreationPort) {}

  async execute(input: CreateDeliveryPlanTicketsInput): Promise<CreateDeliveryPlanTicketsResult> {
    const raised = await this.raiseEach(
      unnumberedDeliverables(input.deliveryMarkdown),
      input,
      0,
      [],
    )
    const githubIssueNumbers = Array.from(
      new Set([...input.recordedIssueNumbers, ...raised.map((item) => item.ticket.number)]),
    ).sort((left, right) => left - right)
    return {
      deliveryMarkdown:
        raised.length === 0
          ? input.deliveryMarkdown
          : annotateDeliverableHeadingsWithIssueNumbers({
              deliveryMarkdown: input.deliveryMarkdown,
              issueNumberByDeliverableCode: new Map(
                raised.map((item) => [item.deliverableCode, item.ticket.number]),
              ),
            }),
      createdTickets: raised.map((item) => item.ticket),
      githubIssueNumbers,
    }
  }

  private async raiseEach(
    deliverables: readonly DeliverableToRaise[],
    input: CreateDeliveryPlanTicketsInput,
    index: number,
    raised: readonly RaisedDeliverableTicket[],
  ): Promise<readonly RaisedDeliverableTicket[]> {
    const deliverable = deliverables[index]
    if (deliverable === undefined) {
      return raised
    }
    const ticket = await this.tickets.createDeliveryTicket({
      title: `${deliverable.code}: ${deliverable.title}`,
      body: ticketBody(input.epicSlug, deliverable),
      milestoneTitle: input.milestoneTitle,
      labels: input.labels,
      requestedAt: input.nowIso,
    })
    return this.raiseEach(deliverables, input, index + 1, [
      ...raised,
      { deliverableCode: deliverable.code, ticket },
    ])
  }
}
