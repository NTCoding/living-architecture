import type { PlannedDeliverable } from '@software-factory/planning-published-language'

const DELIVERABLE_HEADING = /^#### (D\d+\.\d+)[:·-] (.+)$/u
const ISSUE_AT_END_OF_HEADING = /\(#(\d+)\)$/u
const ISSUE_LINE = /^- Issue: #(\d+)\b/u
const ACCEPTANCE_LABEL = /^[-*]\s*acceptance criteria:?$/iu
const BULLET_PREFIX = /^[-*]\s+/u

function indentOf(line: string): number {
  return line.length - line.trimStart().length
}

/**
 * @riviere-role value-object
 * The lines a delivery plan writes about one deliverable, and where its heading is in the plan.
 */
export class PlannedDeliverableSection {
  declare private readonly brand: 'PlannedDeliverableSection'

  private constructor(
    private readonly milestoneCode: string,
    private readonly code: string,
    private readonly heading: string,
    private readonly headingPosition: number,
    private readonly lines: readonly string[],
  ) {}

  static fromHeading(input: {
    readonly milestoneCode: string
    readonly line: string
    readonly position: number
  }): PlannedDeliverableSection | undefined {
    const heading = DELIVERABLE_HEADING.exec(input.line.trim())
    return heading === null
      ? undefined
      : new PlannedDeliverableSection(
          input.milestoneCode,
          String(heading[1]),
          String(heading[2]),
          input.position,
          [input.line],
        )
  }

  withLine(line: string): PlannedDeliverableSection {
    return new PlannedDeliverableSection(
      this.milestoneCode,
      this.code,
      this.heading,
      this.headingPosition,
      [...this.lines, line],
    )
  }

  hasCode(code: string): boolean {
    return this.code === code
  }

  hasHeadingAt(position: number): boolean {
    return this.headingPosition === position
  }

  issueNumber(): number | undefined {
    const written =
      ISSUE_AT_END_OF_HEADING.exec(this.heading) ??
      this.lines.map((line) => ISSUE_LINE.exec(line.trim())).find((match) => match !== null)
    return written === undefined ? undefined : Number.parseInt(String(written[1]), 10)
  }

  toSnapshot(): PlannedDeliverable {
    const issueNumber = this.issueNumber()
    return {
      milestoneCode: this.milestoneCode,
      code: this.code,
      title: this.heading.replace(ISSUE_AT_END_OF_HEADING, '').trim(),
      markdown: this.lines.join('\n').trim(),
      acceptanceCriteria: this.acceptanceCriteria(),
      ...(issueNumber === undefined ? {} : { issueNumber }),
    }
  }

  /** The bullets under "Acceptance criteria", up to the plan's next label for this deliverable. */
  private acceptanceCriteria(): readonly string[] {
    const label = this.lines.findIndex((line) => ACCEPTANCE_LABEL.test(line.trim()))
    if (label === -1) {
      return []
    }
    const labelIndent = indentOf(String(this.lines[label]))
    const written = this.lines.slice(label + 1).filter((line) => line.trim() !== '')
    const end = written.findIndex((line) => indentOf(line) <= labelIndent)
    return (end === -1 ? written : written.slice(0, end))
      .map((line) => line.trim())
      .reduce<
        readonly string[]
      >((criteria, line) => (BULLET_PREFIX.test(line) ? [...criteria, line.replace(BULLET_PREFIX, '')] : [...criteria.slice(0, -1), [...criteria.slice(-1), line].join(' ')]), [])
  }
}
