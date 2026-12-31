import {
  PlanningQuestionNotFoundError,
  PlanningStageQuestionsNotFoundError,
} from '@software-factory/planning-domain-model'
import { EpicNotFoundError, EpicRevisionConflictError } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import {
  epicChangedResponse,
  notFoundResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role http-response-formatter */
export function questionFailureResponse(context: Context, error: unknown): Response {
  if (error instanceof EpicNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof PlanningQuestionNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof PlanningStageQuestionsNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof EpicRevisionConflictError) {
    return epicChangedResponse(context, error.message)
  }
  return unexpectedErrorResponse(context, error)
}
