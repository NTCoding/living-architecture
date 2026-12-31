import { PLANNING_STAGES } from '@software-factory/planning-published-language'
import {
  EpicNotFoundError,
  EpicRevisionConflictError,
  type NotifyAgentOfDocumentEdits,
} from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { z } from 'zod'
import { readRequiredParameter, readValidatedBody } from '../../../../infra/http/http-requests'
import {
  epicChangedResponse,
  notFoundResponse,
  okResponse,
  readOnlyResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface NotifyAgentEntrypointInput {
  readonly notifyAgentOfDocumentEdits: NotifyAgentOfDocumentEdits
  readonly readOnly: boolean
}

const notifyAgentBodySchema = z.object({
  stage: z.enum(PLANNING_STAGES),
})

/** @riviere-role http-entrypoint */
export function createNotifyAgentEntrypoint(
  input: NotifyAgentEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const body = await readValidatedBody(context, notifyAgentBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.notifyAgentOfDocumentEdits.execute({
        epicSlug: slug.value,
        stage: body.value.stage,
      })
      return okResponse(context, { agentRequests: result.agentRequests })
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      if (error instanceof EpicRevisionConflictError) {
        return epicChangedResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}
