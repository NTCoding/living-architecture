import { buildPlanningStageRail } from '@software-factory/planning-domain-model'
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
      stageRail: buildPlanningStageRail({
        stage: loaded.epic.stage,
        documentStatuses: Object.fromEntries(
          loaded.documents.map((document) => [document.docType, document.status]),
        ),
      }),
      documents: loaded.documents,
      threads: loaded.threads,
      agentEdits: loaded.agentEdits,
    }
  }
}
