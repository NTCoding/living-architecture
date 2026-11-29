import {
  projectPlanningBoard,
  type BoardSourcePort,
} from '@software-factory/kanban-boards-domain-model'
import type {
  PlanningBoard,
  PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'

/** @riviere-role query-model-use-case-input */
export interface GetPlanningBoardInput {
  readonly grouping: PlanningBoardGrouping
}

/** @riviere-role query-model */
export interface PlanningBoardQueryModel {
  readonly board: PlanningBoard
}

/** @riviere-role query-model-use-case */
export class GetPlanningBoard {
  constructor(private readonly source: BoardSourcePort) {}

  async execute(input: GetPlanningBoardInput): Promise<PlanningBoardQueryModel> {
    const epics = await this.source.listEpicSummaries()
    return {
      board: projectPlanningBoard(epics, input.grouping),
    }
  }
}
