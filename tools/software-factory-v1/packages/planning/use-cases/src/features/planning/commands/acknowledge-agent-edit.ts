import type { AgentEditNoticeSnapshot } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface AcknowledgeAgentEditInput {
  readonly epicSlug: string
  readonly noticeId: string
}

/** @riviere-role command-use-case-result */
export interface AcknowledgeAgentEditResult {
  readonly notice: AgentEditNoticeSnapshot
}

/** @riviere-role command-use-case */
export class AcknowledgeAgentEdit {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: AcknowledgeAgentEditInput): Promise<AcknowledgeAgentEditResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const notice = epic.acknowledgeAgentEdit({ noticeId: input.noticeId })
    await this.epics.save(epic)
    return { notice }
  }
}
