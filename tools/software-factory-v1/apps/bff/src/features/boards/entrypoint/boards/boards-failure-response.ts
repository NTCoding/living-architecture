import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import type { Context } from 'hono'
import { unexpectedErrorResponse, unavailableResponse } from '../../../../infra/http/http-responses'

/** @riviere-role http-response-formatter */
export function boardsFailureResponse(context: Context, error: unknown): Response {
  if (error instanceof IssueTrackerUnavailableError) {
    return unavailableResponse(context, error.message)
  }
  return unexpectedErrorResponse(context, error)
}
