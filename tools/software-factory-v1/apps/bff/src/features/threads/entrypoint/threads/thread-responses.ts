import {
  CommentThreadNotFoundError,
  CommentThreadResolvedError,
  InvalidStageTransitionError,
} from '@software-factory/planning-domain-model'
import { EpicNotFoundError, EpicRevisionConflictError } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { readRequiredParameter } from '../../../../infra/http/http-requests'
import {
  conflictResponse,
  epicChangedResponse,
  notFoundResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

type ThreadParameters =
  | { readonly found: true; readonly slug: string; readonly threadId: string }
  | { readonly found: false; readonly response: Response }

/** @riviere-role http-response-formatter */
export function readThreadParameters(context: Context): ThreadParameters {
  const slug = readRequiredParameter(context, 'slug')
  if (!slug.found) {
    return slug
  }
  const threadId = readRequiredParameter(context, 'threadId')
  if (!threadId.found) {
    return threadId
  }
  return { found: true, slug: slug.value, threadId: threadId.value }
}

/** @riviere-role http-response-formatter */
export function threadFailureResponse(context: Context, error: unknown): Response {
  if (error instanceof EpicNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof CommentThreadNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof CommentThreadResolvedError || error instanceof InvalidStageTransitionError) {
    return conflictResponse(context, error.message)
  }
  if (error instanceof EpicRevisionConflictError) {
    return epicChangedResponse(context, error.message)
  }
  return unexpectedErrorResponse(context, error)
}
