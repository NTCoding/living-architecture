import {
  AgentEditNotice,
  EpicNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type {
  AgentEditKind,
  AgentEditNoticeSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'

/** @riviere-role command-use-case-input */
export interface RecordAgentEditInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly kind: AgentEditKind
  readonly summary: string
  readonly noticeId?: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface RecordAgentEditResult {
  readonly notice: AgentEditNoticeSnapshot
}

/** @riviere-role command-use-case */
export class RecordAgentEdit {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: RecordAgentEditInput): Promise<RecordAgentEditResult> {
    const epic = await this.store.getEpic(input.epicSlug)
    if (epic === null) {
      throw new EpicNotFoundError(input.epicSlug)
    }
    const existing = await this.store.listAgentEdits(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    const notice = AgentEditNotice.fromNewNotice({
      id: input.noticeId ?? `E-${String(existing.length + 1).padStart(2, '0')}`,
      epicSlug: input.epicSlug,
      docType: input.docType,
      kind: input.kind,
      summary: input.summary,
      nowIso,
    }).toSnapshot()
    await this.store.saveAgentEdit(notice)
    return { notice }
  }
}
