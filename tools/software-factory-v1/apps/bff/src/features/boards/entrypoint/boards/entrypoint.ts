import type {
  GetAllEpicsBoard,
  GetExecutionBoard,
  GetPlanningBoard,
  GetShippedArchive,
} from '@software-factory/kanban-boards-use-cases'
import type { PlanningBoardGrouping } from '@software-factory/kanban-boards-published-language'
import type { Context } from 'hono'
import { okResponse } from '../../../../infra/http/http-responses'
import { boardsFailureResponse } from './boards-failure-response'

/** @riviere-role command-use-case-input */
export interface BoardsEntrypointInput {
  readonly getAllEpicsBoard: GetAllEpicsBoard
  readonly getPlanningBoard: GetPlanningBoard
  readonly getExecutionBoard: GetExecutionBoard
  readonly getShippedArchive: GetShippedArchive
}

/** @riviere-role http-response-formatter */
export function parsePlanningBoardGrouping(raw: string | undefined): PlanningBoardGrouping {
  if (raw === 'stage-by-stage') {
    return 'stage-by-stage'
  }
  return '5-grouped'
}

/** @riviere-role http-entrypoint */
export function createAllEpicsBoardEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const result = await input.getAllEpicsBoard.execute({})
      return okResponse(context, result.board)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createPlanningBoardEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const result = await input.getPlanningBoard.execute({
        grouping: parsePlanningBoardGrouping(context.req.query('grouping')),
      })
      return okResponse(context, result.board)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createExecutionBoardEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const epicSlug = context.req.query('epic')
      const result = await input.getExecutionBoard.execute(
        epicSlug === undefined ? {} : { epicSlug },
      )
      return okResponse(context, result.board)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createShippedArchiveEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const result = await input.getShippedArchive.execute({})
      return okResponse(context, result.archive)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}
