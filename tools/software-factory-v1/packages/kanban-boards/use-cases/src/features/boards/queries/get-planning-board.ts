import { PlanningBoardView } from '@software-factory/kanban-boards-domain-model'
import type {
  PlanningBoard,
  PlanningBoardGrouping,
} from '@software-factory/kanban-boards-published-language'
import type { PlanningBoardSourceReader } from './board-source-snapshot'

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
  constructor(private readonly source: PlanningBoardSourceReader) {}

  async execute(input: GetPlanningBoardInput): Promise<PlanningBoardQueryModel> {
    const snapshot = await this.source.loadPlanningEpics()
    return {
      board: PlanningBoardView.fromEpics(snapshot.epics, input.grouping).toSnapshot(),
    }
  }
}
