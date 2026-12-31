import { PlanningProgress } from '@software-factory/planning-domain-model'
import type {
  AgentEditNoticeSnapshot,
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import type { EpicWorkspaceLoader } from '../data-access/planning/epic-workspace-loader'

/** @riviere-role query-model-use-case-input */
export interface GetEpicWorkspaceInput {
  readonly epicSlug: string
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

/** @riviere-role query-model-use-case */
export class GetEpicWorkspace {
  constructor(private readonly loader: EpicWorkspaceLoader) {}

  async execute(input: GetEpicWorkspaceInput): Promise<EpicWorkspaceQueryModel> {
    const loaded = await this.loader.load(input.epicSlug)
    return {
      epic: loaded.epic,
      stageRail: PlanningProgress.fromSnapshots({
        stage: loaded.epic.stage,
        documents: loaded.documents,
        questions: loaded.questions,
      }).rail(),
      documents: loaded.documents,
      threads: loaded.threads,
      agentEdits: loaded.agentEdits,
      questions: loaded.questions,
      agentRequests: loaded.agentRequests,
    }
  }
}
