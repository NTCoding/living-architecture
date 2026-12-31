import type {
  PlannedDeliverable,
  PlannedMilestone,
} from '@software-factory/planning-published-language'
import type { PlannedDeliverableSection } from './planned-deliverable-section'
import { PlannedMilestoneSection } from './planned-milestone-section'

const LINE_BREAK = /\r?\n/u
const PLAN_TITLE = /^# (.+)$/u
const PLAN_HEADING = /^#{1,4} /u
const CODE_FENCE = /^(?:```|~~~)/u

/** @riviere-role domain-error */
export class PlannedDeliverableNotFoundError extends Error {
  constructor(deliverableCode: string) {
    super(`The delivery plan has no deliverable ${deliverableCode} that waits for a GitHub issue.`)
    this.name = 'PlannedDeliverableNotFoundError'
  }
}

/**
 * @riviere-role value-object
 * The milestones and deliverables an epic's delivery document promises, and the GitHub issue the
 * document writes beside each deliverable.
 */
export class DeliveryPlan {
  declare private readonly brand: 'DeliveryPlan'

  private constructor(
    private readonly lines: readonly string[],
    private readonly sections: readonly PlannedMilestoneSection[],
    private readonly insideDeliverable: boolean,
    private readonly insideCodeBlock: boolean,
  ) {}

  static fromMarkdown(markdown: string): DeliveryPlan {
    return markdown
      .split(LINE_BREAK)
      .reduce((plan, line) => plan.withLine(line), new DeliveryPlan([], [], false, false))
  }

  title(): string | undefined {
    return this.lines
      .map((line) => PLAN_TITLE.exec(line.trim()))
      .filter((heading) => heading !== null)
      .map((heading) => String(heading[1]))
      .at(0)
  }

  milestones(): readonly PlannedMilestone[] {
    return this.sections.map((milestone) => milestone.toSnapshot())
  }

  deliverablesWithoutIssue(): readonly PlannedDeliverable[] {
    return this.waitingForIssue().map((deliverable) => deliverable.toSnapshot())
  }

  /** The code two deliverables of the plan share, or nothing when each one has its own code. */
  repeatedDeliverableCode(): string | undefined {
    const codes = this.sections
      .flatMap((milestone) => milestone.deliverables)
      .map((deliverable) => deliverable.toSnapshot().code)
    return codes.find((code, position) => codes.indexOf(code) !== position)
  }

  /** The plan with the number of a deliverable's GitHub issue at the end of its heading. */
  withIssue(input: {
    readonly deliverableCode: string
    readonly issueNumber: number
  }): DeliveryPlan {
    const deliverable = this.waitingForIssue().find((candidate) =>
      candidate.hasCode(input.deliverableCode),
    )
    if (deliverable === undefined) {
      throw new PlannedDeliverableNotFoundError(input.deliverableCode)
    }
    return DeliveryPlan.fromMarkdown(
      this.lines
        .map((line, position) =>
          deliverable.hasHeadingAt(position)
            ? `${line.trimEnd()} (#${String(input.issueNumber)})`
            : line,
        )
        .join('\n'),
    )
  }

  toString(): string {
    return this.lines.join('\n')
  }

  private waitingForIssue(): readonly PlannedDeliverableSection[] {
    return this.sections
      .flatMap((milestone) => milestone.deliverables)
      .filter((deliverable) => deliverable.issueNumber() === undefined)
  }

  private withLine(line: string): DeliveryPlan {
    const opensOrClosesCodeBlock = CODE_FENCE.test(line.trim())
    if (!this.insideCodeBlock && !opensOrClosesCodeBlock && PLAN_HEADING.test(line.trim())) {
      return this.withHeading(line)
    }
    return new DeliveryPlan(
      [...this.lines, line],
      this.insideDeliverable ? this.sectionsWithDeliverableLine(line) : this.sections,
      this.insideDeliverable,
      this.insideCodeBlock !== opensOrClosesCodeBlock,
    )
  }

  private withHeading(line: string): DeliveryPlan {
    const lines = [...this.lines, line]
    const milestone = PlannedMilestoneSection.fromHeading(line)
    if (milestone !== undefined) {
      return new DeliveryPlan(lines, [...this.sections, milestone], false, false)
    }
    const opened = this.sections.at(-1)?.withDeliverableHeading(line, this.lines.length)
    return opened === undefined
      ? new DeliveryPlan(lines, this.sections, false, false)
      : new DeliveryPlan(lines, [...this.sections.slice(0, -1), opened], true, false)
  }

  private sectionsWithDeliverableLine(line: string): readonly PlannedMilestoneSection[] {
    return this.sections.map((milestone, index) =>
      index === this.sections.length - 1 ? milestone.withDeliverableLine(line) : milestone,
    )
  }
}
