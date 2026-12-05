import { ExecutionBoardView } from '@software-factory/kanban-boards-domain-model'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import type { ExecutionBoardSourceReader } from './board-source-snapshot'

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
  constructor(private readonly source: ExecutionBoardSourceReader) {}

  async execute(input: GetExecutionBoardInput): Promise<ExecutionBoardQueryModel> {
    const snapshot = await this.source.loadExecutionBoardData(input.epicSlug)
    return {
      board: ExecutionBoardView.fromSources(snapshot).toSnapshot(),
    }
  }
}
