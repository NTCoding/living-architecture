import type {
  AgentEditNoticeSnapshot,
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  EpicSummary,
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model */
export interface EpicListQueryModel {
  readonly epics: readonly EpicSummary[]
}

/** @riviere-role query-model-value */
export interface EpicWorkspaceLoadResult {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/** @riviere-role query-model */
export interface EpicWorkspaceQueryModel {
  readonly epic: EpicSnapshot
  readonly stageRail: readonly PlanningStageRailRow[]
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
  readonly agentRequests: readonly AgentRequestSnapshot[]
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
