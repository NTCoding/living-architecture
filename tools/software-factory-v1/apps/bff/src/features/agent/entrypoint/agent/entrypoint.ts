import { AGENT_REQUEST_JOBS, PLANNING_STAGES } from '@software-factory/planning-published-language'
import {
  AgentRequestNotFoundError,
  EpicNotFoundError,
  EpicRevisionConflictError,
  type CompleteAgentRequest,
  type ListPendingAgentWork,
} from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { z } from 'zod'
import type { NodeFsWatcher } from '../../../../infra/external-clients/node-fs-watcher/node-fs-watcher'
import {
  normalizeAgentWaitEpicFilter,
  parseAgentWaitTimeoutMs,
  waitForPendingAgentWork,
} from '../_platform/wait-for-pending-agent-work'
import { readRequiredParameter, readValidatedBody } from '../../../../infra/http/http-requests'
import {
  epicChangedResponse,
  errorResponse,
  notFoundResponse,
  okResponse,
  readOnlyResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface AgentWaitEntrypointInput {
  readonly listPendingAgentWork: ListPendingAgentWork
  readonly watcher: NodeFsWatcher
}

/** @riviere-role command-use-case-input */
export interface CompleteAgentRequestEntrypointInput {
  readonly completeAgentRequest: CompleteAgentRequest
  readonly readOnly: boolean
}

/** @riviere-role http-entrypoint */
export function createAgentWaitEntrypoint(
  input: AgentWaitEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const timeout = parseAgentWaitTimeoutMs(context.req.query('timeoutMs'))
    if (!timeout.valid) {
      return errorResponse(context, 400, 'invalid-query', timeout.message)
    }
    const epicSlug = normalizeAgentWaitEpicFilter(context.req.query('epic'))
    const queryInput = epicSlug === undefined ? {} : { epicSlug }
    try {
      const outcome = await waitForPendingAgentWork({
        readPendingWork: async () => (await input.listPendingAgentWork.execute(queryInput)).items,
        watcher: input.watcher,
        timeoutMs: timeout.value,
        signal: context.req.raw.signal,
      })
      return okResponse(context, outcome)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}

const completeRequestBodySchema = z.object({
  job: z.enum(AGENT_REQUEST_JOBS),
  stage: z.enum(PLANNING_STAGES),
})

/** @riviere-role http-entrypoint */
export function createCompleteAgentRequestEntrypoint(
  input: CompleteAgentRequestEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const body = await readValidatedBody(context, completeRequestBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.completeAgentRequest.execute({
        epicSlug: slug.value,
        job: body.value.job,
        stage: body.value.stage,
      })
      return okResponse(context, result)
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      if (error instanceof AgentRequestNotFoundError) {
        return errorResponse(context, 409, 'nothing-to-complete', error.message)
      }
      if (error instanceof EpicRevisionConflictError) {
        return epicChangedResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}
