import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import type { PlanningDocumentLoader } from '../data-access/planning/planning-document-loader'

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
  constructor(private readonly loader: PlanningDocumentLoader) {}

  execute(input: ReadPlanningDocumentInput): Promise<PlanningDocumentQueryModel> {
    return this.loader.load(input.epicSlug, input.docType)
  }
}
