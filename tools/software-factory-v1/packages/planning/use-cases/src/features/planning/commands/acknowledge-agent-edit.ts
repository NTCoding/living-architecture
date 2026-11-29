import {
  AgentEditNotice,
  AgentEditNoticeNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type { AgentEditNoticeSnapshot } from '@software-factory/planning-published-language'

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
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: AcknowledgeAgentEditInput): Promise<AcknowledgeAgentEditResult> {
    const edits = await this.store.listAgentEdits(input.epicSlug)
    const current = edits.find((notice) => notice.id === input.noticeId)
    if (current === undefined) {
      throw new AgentEditNoticeNotFoundError(input.noticeId)
    }
    const acknowledged = AgentEditNotice.fromSnapshot(current).acknowledge().toSnapshot()
    await this.store.saveAgentEdit(acknowledged)
    return { notice: acknowledged }
  }
}
