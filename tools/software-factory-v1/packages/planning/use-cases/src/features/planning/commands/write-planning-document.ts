import {
  planningStagesProducingDocument,
  refuseDraftApprovalClaim,
} from '@software-factory/planning-domain-model'
import type {
  DocumentStatus,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface WritePlanningDocumentInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly markdown: string
  readonly expectedRevision: string
  readonly status?: DocumentStatus
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface WritePlanningDocumentResult {
  readonly document: PlanningDocumentSnapshot
  readonly detachedThreadIds: readonly string[]
}

/** @riviere-role command-use-case */
export class WritePlanningDocument {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: WritePlanningDocumentInput): Promise<WritePlanningDocumentResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    if (input.status === 'draft') {
      refuseDraftApprovalClaim({ docType: input.docType, markdown: input.markdown })
    }
    const outcome = epic.writeDocument({
      docType: input.docType,
      markdown: input.markdown,
      expectedRevision: input.expectedRevision,
      ...(input.status === undefined ? {} : { status: input.status }),
      nowIso,
    })
    epic.retireQuestionsOfStages(planningStagesProducingDocument(input.docType))
    await this.epics.save(epic)
    return outcome
  }
}
