import { PlanningBoardView } from '@software-factory/kanban-boards-domain-model'
import type {
  PlanningBoard,
  PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'
import type { BoardSourceLoader } from '../data-access/boards/board-source-loader'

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
  constructor(private readonly loader: BoardSourceLoader) {}

  async execute(input: GetPlanningBoardInput): Promise<PlanningBoardQueryModel> {
    const snapshot = await this.loader.loadPlanningBoard()
    return {
      board: PlanningBoardView.fromEpics(snapshot.epics, input.grouping).toSnapshot(),
    }
  }
}
