import type {
  ChangeRequest,
  MilestoneTicketItem,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

const DELIVERABLE_HEADING_PATTERN = /^#### (D\d+\.\d+)[:·-] (.+)$/
const ISSUE_REF_PATTERN = /#(\d+)/
const TRAILING_ISSUE_PATTERN = /\(#\d+\)$/
const ISSUE_LINE_PREFIX = '- Issue:'

function issueNumberIn(text: string): number | undefined {
  const match = ISSUE_REF_PATTERN.exec(text)
  return match === null ? undefined : Number.parseInt(String(match[1]), 10)
}

/** @riviere-role value-object */
export class PlannedDeliverable {
  declare private readonly brand: 'PlannedDeliverable'

  private constructor(
    private readonly headingLine: string,
    private readonly code: string,
    private readonly title: string,
    private readonly ticketNumber: number | undefined,
  ) {}

  static fromHeading(line: string): PlannedDeliverable | undefined {
    const heading = DELIVERABLE_HEADING_PATTERN.exec(line.trim())
    if (heading === null) {
      return undefined
    }
    const title = String(heading[2])
    return new PlannedDeliverable(
      line,
      String(heading[1]),
      title.trim().replace(TRAILING_ISSUE_PATTERN, '').trim(),
      issueNumberIn(title),
    )
  }

  withIssueFrom(bodyLine: string): PlannedDeliverable {
    if (this.hasTicket() || !bodyLine.startsWith(ISSUE_LINE_PREFIX)) {
      return this
    }
    return new PlannedDeliverable(this.headingLine, this.code, this.title, issueNumberIn(bodyLine))
  }

  hasTicket(): boolean {
    return this.ticketNumber !== undefined
  }

  matchTicket(
    tickets: readonly TrackedTicket[],
    changeRequests: readonly ChangeRequest[],
  ): MilestoneTicketItem {
    const { code, title, ticketNumber } = this
    if (ticketNumber === undefined) {
      return { code, title, changeRequests: [] }
    }
    const ticket = tickets.find((candidate) => candidate.number === ticketNumber)
    return {
      code,
      title,
      ticketNumber,
      ...(ticket === undefined ? {} : { ticket }),
      changeRequests: changeRequests.filter((changeRequest) =>
        changeRequest.linkedTicketNumbers.includes(ticketNumber),
      ),
    }
  }

  toUnnumbered(milestoneCode: string): {
    readonly milestoneCode: string
    readonly code: string
    readonly title: string
  } {
    return { milestoneCode, code: this.code, title: this.title }
  }

  headingWithIssueNumber(issueNumberByDeliverableCode: ReadonlyMap<string, number>): string {
    const issueNumber = issueNumberByDeliverableCode.get(this.code)
    if (issueNumber === undefined || TRAILING_ISSUE_PATTERN.test(this.headingLine.trim())) {
      return this.headingLine
    }
    return `${this.headingLine} (#${String(issueNumber)})`
  }
}
