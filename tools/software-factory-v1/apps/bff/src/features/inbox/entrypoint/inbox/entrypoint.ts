import type { GetInbox } from '@software-factory/inbox-use-cases'
import type { Context } from 'hono'
import { okResponse, unexpectedErrorResponse } from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface InboxEntrypointInput {
  readonly getInbox: GetInbox
}

/** @riviere-role http-entrypoint */
export function createInboxEntrypoint(
  input: InboxEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const includeRead = context.req.query('includeRead')
      const result = await input.getInbox.execute(
        includeRead === 'false' ? { includeRead: false } : {},
      )
      return okResponse(context, result.inbox)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}
