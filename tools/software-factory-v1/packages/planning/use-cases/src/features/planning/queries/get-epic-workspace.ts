import { EpicNotFoundError, type PlanningStorePort } from '@software-factory/planning-domain-model'
import {
  PLANNING_DOCUMENT_TYPES,
  type AgentEditNoticeSnapshot,
  type CommentThreadSnapshot,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model-use-case-input */
export interface GetEpicWorkspaceInput {
  readonly epicSlug: string
}

/** @riviere-role query-model */
export interface EpicWorkspaceQueryModel {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
}

/** @riviere-role query-model-use-case */
export class GetEpicWorkspace {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: GetEpicWorkspaceInput): Promise<EpicWorkspaceQueryModel> {
    const epic = await this.store.getEpic(input.epicSlug)
    if (epic === null) {
      throw new EpicNotFoundError(input.epicSlug)
    }
    const [maybeDocuments, threads, agentEdits] = await Promise.all([
      Promise.all(
        PLANNING_DOCUMENT_TYPES.map((docType) => this.store.readDocument(input.epicSlug, docType)),
      ),
      this.store.listThreads(input.epicSlug),
      this.store.listAgentEdits(input.epicSlug),
    ])
    const documents = maybeDocuments.filter((doc): doc is PlanningDocumentSnapshot => doc !== null)
    return { epic, documents, threads, agentEdits }
  }
}
