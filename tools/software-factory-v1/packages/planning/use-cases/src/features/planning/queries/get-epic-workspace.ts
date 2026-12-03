import { PlanningProgress } from '@software-factory/planning-domain-model'
import type { EpicWorkspaceLoader } from '../data-access/planning/planning-query-loaders'
import type { EpicWorkspaceQueryModel } from './planning-query-models'

/** @riviere-role query-model-use-case-input */
export interface GetEpicWorkspaceInput {
  readonly epicSlug: string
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
