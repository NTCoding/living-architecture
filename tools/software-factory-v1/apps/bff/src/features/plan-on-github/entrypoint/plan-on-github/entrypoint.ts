import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import {
  PlanWithoutDocumentsError,
  type GetPlanOnGitHub,
} from '@software-factory/issue-tracking-use-cases/node'
import { EpicNotFoundError, type GetEpicWorkspace } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { readRequiredParameter } from '../../../../infra/http/http-requests'
import {
  conflictResponse,
  notFoundResponse,
  okResponse,
  readOnlyResponse,
  unavailableResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface PlanOnGitHubEntrypointInput {
  readonly getEpicWorkspace: GetEpicWorkspace
  readonly getPlanOnGitHub: GetPlanOnGitHub
  readonly storePlan: (plan: {
    readonly epicSlug: string
    readonly epicCode: string
    readonly epicTitle: string
  }) => Promise<void>
  readonly readOnly: boolean
}

/** @riviere-role http-entrypoint */
export function createPlanOnGitHubEntrypoint(
  input: PlanOnGitHubEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    try {
      const { planOnGitHub } = await input.getPlanOnGitHub.execute({ epicSlug: slug.value })
      return okResponse(context, planOnGitHub)
    } catch (error) {
      return error instanceof IssueTrackerUnavailableError
        ? unavailableResponse(context, error.message)
        : unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createStorePlanEntrypoint(
  input: PlanOnGitHubEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    try {
      const { epic } = await input.getEpicWorkspace.execute({ epicSlug: slug.value })
      await input.storePlan({ epicSlug: epic.slug, epicCode: epic.code, epicTitle: epic.title })
      return okResponse(context, {})
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      if (error instanceof PlanWithoutDocumentsError) {
        return conflictResponse(context, error.message)
      }
      return error instanceof IssueTrackerUnavailableError
        ? unavailableResponse(context, error.message)
        : unexpectedErrorResponse(context, error)
    }
  }
}
