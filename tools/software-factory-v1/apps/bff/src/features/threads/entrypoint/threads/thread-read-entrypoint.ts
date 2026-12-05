import type { Context } from 'hono'
import { okResponse, readOnlyResponse } from '../../../../infra/http/http-responses'
import type { ThreadsEntrypointInput } from './entrypoint'
import { readThreadParameters, threadFailureResponse } from './thread-responses'

/** @riviere-role http-entrypoint */
export function createThreadReadEntrypoint(
  input: ThreadsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const parameters = readThreadParameters(context)
    if (!parameters.found) {
      return parameters.response
    }
    try {
      const result = await input.markCommentThreadRead.execute({
        epicSlug: parameters.slug,
        threadId: parameters.threadId,
      })
      return okResponse(context, result.thread)
    } catch (error) {
      return threadFailureResponse(context, error)
    }
  }
}
