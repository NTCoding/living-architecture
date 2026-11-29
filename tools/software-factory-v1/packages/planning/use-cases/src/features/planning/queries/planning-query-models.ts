import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  EpicSummary,
  PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model */
export interface EpicListQueryModel {
  readonly epics: readonly EpicSummary[]
}

/** @riviere-role query-model */
export interface EpicWorkspaceQueryModel {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
}

/** @riviere-role query-model */
export interface PlanningDocumentQueryModel {
  readonly document: PlanningDocumentSnapshot
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
}

/** @riviere-role query-model */
export interface CommentThreadListQueryModel {
  readonly threads: readonly CommentThreadSnapshot[]
}
