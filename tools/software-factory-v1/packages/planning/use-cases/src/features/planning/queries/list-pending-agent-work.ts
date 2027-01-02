import type { AgentRequestJob, PlanningStage } from '@software-factory/planning-published-language'
import { EpicNotFoundError } from '../data-access/planning/epic-not-found-error'
import type { EpicListLoader } from '../data-access/planning/epic-list-loader'
import type { EpicWorkspaceLoader } from '../data-access/planning/epic-workspace-loader'

/** @riviere-role query-model-value */
export interface PendingAgentWorkItem {
  readonly epicSlug: string
  readonly epicTitle: string
  readonly epicStage: PlanningStage
  readonly job: AgentRequestJob
  readonly stage: PlanningStage
}

/** @riviere-role query-model-use-case-input */
export interface ListPendingAgentWorkInput {
  readonly epicSlug?: string | undefined
}

/** @riviere-role query-model */
export interface ListPendingAgentWorkResult {
  readonly items: readonly PendingAgentWorkItem[]
}

/** @riviere-role query-model-use-case */
export class ListPendingAgentWork {
  constructor(
    private readonly epicList: EpicListLoader,
    private readonly workspaceLoader: EpicWorkspaceLoader,
  ) {}

  async execute(input: ListPendingAgentWorkInput): Promise<ListPendingAgentWorkResult> {
    if (input.epicSlug !== undefined) {
      return { items: await this.loadEpicItems(input.epicSlug) }
    }
    const list = await this.epicList.load('active')
    const groups = await Promise.all(list.epics.map((epic) => this.loadEpicItems(epic.slug)))
    return { items: groups.flat() }
  }

  private async loadEpicItems(epicSlug: string): Promise<readonly PendingAgentWorkItem[]> {
    try {
      const workspace = await this.workspaceLoader.load(epicSlug)
      return workspace.agentRequests.map((request) => ({
        epicSlug: workspace.epic.slug,
        epicTitle: workspace.epic.title,
        epicStage: workspace.epic.stage,
        job: request.job,
        stage: request.stage,
      }))
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return []
      }
      throw error
    }
  }
}
