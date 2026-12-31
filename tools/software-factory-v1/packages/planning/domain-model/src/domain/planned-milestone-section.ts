import type { PlannedMilestone } from '@software-factory/planning-published-language'
import { PlannedDeliverableSection } from './planned-deliverable-section'

const MILESTONE_HEADING = /^### (M\d+)[:·-] (.+)$/u

/**
 * @riviere-role value-object
 * One milestone of a delivery plan and the deliverables the plan writes under it.
 */
export class PlannedMilestoneSection {
  declare private readonly brand: 'PlannedMilestoneSection'

  private constructor(
    private readonly code: string,
    private readonly title: string,
    readonly deliverables: readonly PlannedDeliverableSection[],
  ) {}

  static fromHeading(line: string): PlannedMilestoneSection | undefined {
    const heading = MILESTONE_HEADING.exec(line.trim())
    return heading === null
      ? undefined
      : new PlannedMilestoneSection(String(heading[1]), String(heading[2]).trim(), [])
  }

  /** The milestone with the deliverable this heading opens, or nothing when it opens none. */
  withDeliverableHeading(line: string, position: number): PlannedMilestoneSection | undefined {
    const deliverable = PlannedDeliverableSection.fromHeading({
      milestoneCode: this.code,
      line,
      position,
    })
    return deliverable === undefined
      ? undefined
      : new PlannedMilestoneSection(this.code, this.title, [...this.deliverables, deliverable])
  }

  withDeliverableLine(line: string): PlannedMilestoneSection {
    return new PlannedMilestoneSection(
      this.code,
      this.title,
      this.deliverables.map((deliverable, index) =>
        index === this.deliverables.length - 1 ? deliverable.withLine(line) : deliverable,
      ),
    )
  }

  toSnapshot(): PlannedMilestone {
    return {
      code: this.code,
      title: this.title,
      deliverables: this.deliverables.map((deliverable) => deliverable.toSnapshot()),
    }
  }
}
