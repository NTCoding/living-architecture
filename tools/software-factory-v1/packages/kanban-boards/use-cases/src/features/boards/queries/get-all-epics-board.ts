import { AllEpicsBoardView } from '@software-factory/kanban-boards-domain-model'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import type { BoardSourceLoader } from '../data-access/boards/board-source-loader'

/** @riviere-role query-model-use-case-input */
export interface GetAllEpicsBoardInput {
  readonly epicSlugs?: readonly string[]
}

/** @riviere-role query-model */
export interface AllEpicsBoardQueryModel {
  readonly board: AllEpicsBoard
}

/** @riviere-role query-model-use-case */
export class GetAllEpicsBoard {
  constructor(private readonly loader: BoardSourceLoader) {}

  async execute(input: GetAllEpicsBoardInput): Promise<AllEpicsBoardQueryModel> {
    const snapshot = await this.loader.loadAllEpicsBoard(input.epicSlugs)
    return {
      board: AllEpicsBoardView.fromSources(snapshot).toSnapshot(),
    }
  }
}
