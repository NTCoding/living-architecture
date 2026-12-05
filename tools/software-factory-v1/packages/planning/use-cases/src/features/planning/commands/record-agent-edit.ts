import type {
  AgentEditKind,
  AgentEditNoticeSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface RecordAgentEditInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly kind: AgentEditKind
  readonly summary: string
  readonly noticeId?: string
  readonly threadId?: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface RecordAgentEditResult {
  readonly notice: AgentEditNoticeSnapshot
}

/** @riviere-role command-use-case */
export class RecordAgentEdit {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: RecordAgentEditInput): Promise<RecordAgentEditResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const notice = epic.recordAgentEdit({
      docType: input.docType,
      kind: input.kind,
      summary: input.summary,
      ...(input.noticeId === undefined ? {} : { noticeId: input.noticeId }),
      ...(input.threadId === undefined ? {} : { threadId: input.threadId }),
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    await this.epics.save(epic)
    return { notice }
  }
}
