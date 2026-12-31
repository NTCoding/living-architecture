import { ExecutionBoardView } from '@software-factory/kanban-boards-domain-model'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import type { BoardSourceLoader } from '../data-access/boards/board-source-loader'

/** @riviere-role query-model-use-case-input */
export interface GetExecutionBoardInput {
  readonly epicSlug?: string
}

/** @riviere-role query-model */
export interface ExecutionBoardQueryModel {
  readonly board: ExecutionBoard
}

/** @riviere-role query-model-use-case */
export class GetExecutionBoard {
  constructor(private readonly loader: BoardSourceLoader) {}

  async execute(input: GetExecutionBoardInput): Promise<ExecutionBoardQueryModel> {
    const snapshot = await this.loader.loadExecutionBoard(input.epicSlug)
    return {
      board: ExecutionBoardView.fromSources(snapshot).toSnapshot(),
    }
  }
}
