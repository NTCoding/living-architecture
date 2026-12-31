import { AgentEditNoticeNotFoundError } from '@software-factory/planning-domain-model'
import {
  EpicNotFoundError,
  EpicRevisionConflictError,
  type AcknowledgeAgentEdit,
} from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { readRequiredParameter } from '../../../../infra/http/http-requests'
import {
  epicChangedResponse,
  notFoundResponse,
  okResponse,
  readOnlyResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface AgentEditsEntrypointInput {
  readonly acknowledgeAgentEdit: AcknowledgeAgentEdit
  readonly readOnly: boolean
}

/** @riviere-role http-entrypoint */
export function createAcknowledgeAgentEditEntrypoint(
  input: AgentEditsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const noticeId = readRequiredParameter(context, 'noticeId')
    if (!noticeId.found) {
      return noticeId.response
    }
    try {
      const result = await input.acknowledgeAgentEdit.execute({
        epicSlug: slug.value,
        noticeId: noticeId.value,
      })
      return okResponse(context, result.notice)
    } catch (error) {
      if (error instanceof EpicNotFoundError || error instanceof AgentEditNoticeNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      if (error instanceof EpicRevisionConflictError) {
        return epicChangedResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}
