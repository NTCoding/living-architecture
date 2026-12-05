import type {
  ChangeRequest,
  MilestoneTicketGroup,
  MilestoneTicketItem,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

interface ParsedDeliverable {
  readonly code: string
  readonly title: string
  readonly ticketNumber?: number | undefined
}

interface ParsedMilestone {
  readonly code: string
  readonly title: string
  readonly deliverables: ParsedDeliverable[]
}

const MILESTONE_HEADING_PATTERN = /^### (M\d+)[:·-] (.+)$/
const DELIVERABLE_HEADING_PATTERN = /^#### (D\d+\.\d+)[:·-] (.+)$/
const ISSUE_REF_PATTERN = /#(\d+)/
const TRAILING_ISSUE_PATTERN = /\(#\d+\)$/

function stripIssueRef(rawTitle: string): string {
  return rawTitle.trim().replace(TRAILING_ISSUE_PATTERN, '').trim()
}

function isTicketMergedOrClosed(
  ticket: TrackedTicket | undefined,
  changeRequests: readonly ChangeRequest[],
): boolean {
  if (ticket?.state === 'closed') {
    return true
  }
  return changeRequests.some((cr) => cr.state === 'merged')
}

function buildMilestoneGroup(
  milestone: ParsedMilestone,
  ticketByNumber: ReadonlyMap<number, TrackedTicket>,
  crsByTicket: ReadonlyMap<number, readonly ChangeRequest[]>,
): MilestoneTicketGroup {
  const deliverables: readonly MilestoneTicketItem[] = milestone.deliverables.map((item) => {
    const ticket =
      item.ticketNumber === undefined ? undefined : ticketByNumber.get(item.ticketNumber)
    const changeRequests =
      item.ticketNumber === undefined ? [] : (crsByTicket.get(item.ticketNumber) ?? [])
    return {
      code: item.code,
      title: item.title,
      ...(item.ticketNumber === undefined ? {} : { ticketNumber: item.ticketNumber }),
      ...(ticket === undefined ? {} : { ticket }),
      changeRequests,
    }
  })
  const mergedCount = deliverables.filter((item) =>
    isTicketMergedOrClosed(item.ticket, item.changeRequests),
  ).length
  return {
    code: milestone.code,
    title: milestone.title,
    deliverables,
    mergedCount,
    totalCount: deliverables.length,
  }
}

function indexChangeRequests(
  changeRequests: readonly ChangeRequest[],
): ReadonlyMap<number, readonly ChangeRequest[]> {
  const map = new Map<number, ChangeRequest[]>()
  for (const cr of changeRequests) {
    for (const issueNumber of cr.linkedTicketNumbers) {
      const existing = map.get(issueNumber) ?? []
      map.set(issueNumber, [...existing, cr])
    }
  }
  return map
}

function parseIssueNumberFromLine(line: string): number | undefined {
  const match = ISSUE_REF_PATTERN.exec(line)
  return match === null ? undefined : Number.parseInt(String(match[1]), 10)
}

function attachIssueFromBodyLine(activeMilestone: ParsedMilestone, line: string): void {
  const activeDeliverable = activeMilestone.deliverables.at(-1)
  if (
    activeDeliverable === undefined ||
    activeDeliverable.ticketNumber !== undefined ||
    !line.startsWith('- Issue:')
  ) {
    return
  }
  const ticketNumber = parseIssueNumberFromLine(line)
  if (ticketNumber !== undefined) {
    activeMilestone.deliverables[activeMilestone.deliverables.length - 1] = {
      ...activeDeliverable,
      ticketNumber,
    }
  }
}

function processLine(line: string, milestones: ParsedMilestone[]): void {
  const milestoneMatch = MILESTONE_HEADING_PATTERN.exec(line)
  if (milestoneMatch !== null) {
    milestones.push({
      code: String(milestoneMatch[1]),
      title: String(milestoneMatch[2]).trim(),
      deliverables: [],
    })
    return
  }
  const activeMilestone = milestones.at(-1)
  if (activeMilestone === undefined) {
    return
  }
  const deliverableMatch = DELIVERABLE_HEADING_PATTERN.exec(line)
  if (deliverableMatch !== null) {
    const rawTitle = String(deliverableMatch[2])
    const ticketNumber = parseIssueNumberFromLine(rawTitle)
    activeMilestone.deliverables.push({
      code: String(deliverableMatch[1]),
      title: stripIssueRef(rawTitle),
      ...(ticketNumber === undefined ? {} : { ticketNumber }),
    })
    return
  }
  attachIssueFromBodyLine(activeMilestone, line)
}

function extractParsedMilestones(markdown: string): readonly ParsedMilestone[] {
  const milestones: ParsedMilestone[] = []
  for (const rawLine of markdown.split(/\r?\n/)) {
    processLine(rawLine.trim(), milestones)
  }
  return milestones
}

const DELIVERABLE_LINE_PATTERN = /^#### (D\d+\.\d+)[:·-] /

function annotateDeliverableLine(
  line: string,
  issueNumberByDeliverableCode: ReadonlyMap<string, number>,
): string {
  const heading = DELIVERABLE_LINE_PATTERN.exec(line.trim())
  if (heading === null) {
    return line
  }
  const issueNumber = issueNumberByDeliverableCode.get(String(heading[1]))
  if (issueNumber === undefined || TRAILING_ISSUE_PATTERN.test(line.trim())) {
    return line
  }
  return `${line} (#${String(issueNumber)})`
}

/** @riviere-role value-object */
export class DeliveryPlan {
  declare private readonly brand: 'DeliveryPlan'

  private constructor(
    private readonly rawMarkdown: string,
    private readonly parsedMilestones: readonly ParsedMilestone[],
  ) {}

  static fromMarkdown(markdown: string): DeliveryPlan {
    return new DeliveryPlan(markdown, extractParsedMilestones(markdown))
  }

  matchTickets(input: {
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  }): readonly MilestoneTicketGroup[] {
    const ticketByNumber = new Map(input.tickets.map((ticket) => [ticket.number, ticket]))
    const crsByTicket = indexChangeRequests(input.changeRequests)
    return this.parsedMilestones.map((milestone) =>
      buildMilestoneGroup(milestone, ticketByNumber, crsByTicket),
    )
  }

  unnumberedDeliverables(): readonly {
    readonly milestoneCode: string
    readonly code: string
    readonly title: string
  }[] {
    return this.parsedMilestones.flatMap((milestone) =>
      milestone.deliverables.flatMap((deliverable) =>
        deliverable.ticketNumber === undefined
          ? [{ milestoneCode: milestone.code, code: deliverable.code, title: deliverable.title }]
          : [],
      ),
    )
  }

  annotateDeliverablesWithIssueNumbers(
    issueNumberByDeliverableCode: ReadonlyMap<string, number>,
  ): string {
    return this.rawMarkdown
      .split('\n')
      .map((line) => annotateDeliverableLine(line, issueNumberByDeliverableCode))
      .join('\n')
  }
}
