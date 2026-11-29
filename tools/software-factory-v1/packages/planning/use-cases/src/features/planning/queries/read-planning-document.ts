import {
  EpicNotFoundError,
  PlanningDocumentNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model-use-case-input */
export interface ReadPlanningDocumentInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
}

/** @riviere-role query-model */
export interface PlanningDocumentQueryModel {
  readonly document: PlanningDocumentSnapshot
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
}

/** @riviere-role query-model-use-case */
export class ReadPlanningDocument {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: ReadPlanningDocumentInput): Promise<PlanningDocumentQueryModel> {
    const epic = await this.store.getEpic(input.epicSlug)
    if (epic === null) {
      throw new EpicNotFoundError(input.epicSlug)
    }
    const document = await this.store.readDocument(input.epicSlug, input.docType)
    if (document === null) {
      throw new PlanningDocumentNotFoundError(input.epicSlug, input.docType)
    }
    const [threads, agentEdits] = await Promise.all([
      this.store.listThreads(input.epicSlug, input.docType),
      this.store.listAgentEdits(input.epicSlug, input.docType),
    ])
    return { document, threads, agentEdits }
  }
}
