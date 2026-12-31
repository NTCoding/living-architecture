import { DraftMarkdown } from '@software-factory/planning-domain-model'
import type {
  AgentRequestSnapshot,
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
  /** The request this change answers. The epic completes it in the same save. */
  readonly servedRequest?: AgentRequestSnapshot | undefined
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface WritePlanningDocumentResult {
  readonly document: PlanningDocumentSnapshot
  readonly detachedThreadIds: readonly string[]
  readonly requestCompleted: boolean
}

/** @riviere-role command-use-case */
export class WritePlanningDocument {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: WritePlanningDocumentInput): Promise<WritePlanningDocumentResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    if (input.status === 'draft') {
      DraftMarkdown.fromText(input.docType, input.markdown)
    }
    const outcome = epic.writeDocument({
      docType: input.docType,
      markdown: input.markdown,
      expectedRevision: input.expectedRevision,
      ...(input.status === undefined ? {} : { status: input.status }),
      nowIso,
    })
    epic.retireQuestionsForDocument(input.docType)
    const requestCompleted =
      input.servedRequest !== undefined && epic.completeAgentRequest(input.servedRequest)
    await this.epics.save(epic)
    return { ...outcome, requestCompleted }
  }
}
