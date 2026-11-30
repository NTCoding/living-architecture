import { PlanningQuestionNotFoundError } from '@software-factory/planning-domain-model'
import { EpicNotFoundError } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import {
  notFoundResponse,
  readRequiredParameter,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

type QuestionParameters =
  | { readonly found: true; readonly slug: string; readonly questionId: string }
  | { readonly found: false; readonly response: Response }

/** @riviere-role http-response-formatter */
export function readQuestionParameters(context: Context): QuestionParameters {
  const slug = readRequiredParameter(context, 'slug')
  if (!slug.found) {
    return slug
  }
  const questionId = readRequiredParameter(context, 'questionId')
  if (!questionId.found) {
    return questionId
  }
  return { found: true, slug: slug.value, questionId: questionId.value }
}

/** @riviere-role http-response-formatter */
export function questionFailureResponse(context: Context, error: unknown): Response {
  if (error instanceof EpicNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof PlanningQuestionNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  return unexpectedErrorResponse(context, error)
}
