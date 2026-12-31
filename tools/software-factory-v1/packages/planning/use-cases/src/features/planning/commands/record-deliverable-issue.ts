import type { EpicSnapshot } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface RecordDeliverableIssueInput {
  readonly epicSlug: string
  readonly deliverableCode: string
  readonly issueNumber: number
  readonly githubMilestone: string
  readonly nowIso: string
}

/** @riviere-role command-use-case-result */
export interface RecordDeliverableIssueResult {
  readonly epic: EpicSnapshot
}

/**
 * @riviere-role command-use-case
 * Writes the number of a deliverable's GitHub issue into the epic's delivery plan.
 */
export class RecordDeliverableIssue {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: RecordDeliverableIssueInput): Promise<RecordDeliverableIssueResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    epic.recordDeliverableIssue(input)
    await this.epics.save(epic)
    return { epic: epic.toSnapshot() }
  }
}
