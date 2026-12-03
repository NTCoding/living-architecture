import {
  EpicNotFoundError,
  type CreateCommentThread,
  type ListCommentThreads,
  type MarkCommentThreadRead,
  type ReplyToCommentThread,
  type ReopenCommentThread,
  type ResolveCommentThread,
} from '@software-factory/planning-use-cases'
import {
  PLANNING_AUTHOR_ROLES,
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentType,
  type TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type { Context } from 'hono'
import { z } from 'zod'
import { readThreadParameters, threadFailureResponse } from './thread-responses'
import {
  notFoundResponse,
  okResponse,
  readOnlyResponse,
  readRequiredParameter,
  readValidatedBody,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface ThreadsEntrypointInput {
  readonly listCommentThreads: ListCommentThreads
  readonly createCommentThread: CreateCommentThread
  readonly replyToCommentThread: ReplyToCommentThread
  readonly resolveCommentThread: ResolveCommentThread
  readonly reopenCommentThread: ReopenCommentThread
  readonly markCommentThreadRead: MarkCommentThreadRead
  readonly readOnly: boolean
}

const anchorSchema = z.object({
  quote: z.string().min(1),
  prefix: z.string(),
  suffix: z.string(),
  headingPath: z.string(),
})

const createThreadBodySchema = z.object({
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  anchor: anchorSchema,
  body: z.string().min(1),
  author: z.enum(PLANNING_AUTHOR_ROLES).optional(),
})

const replyBodySchema = z.object({
  body: z.string().min(1),
  author: z.enum(PLANNING_AUTHOR_ROLES).optional(),
})

/** @riviere-role http-response-formatter */
export function parseThreadDocumentTypeFilter(
  raw: string | undefined,
): PlanningDocumentType | undefined {
  if (raw === undefined) {
    return undefined
  }
  return PLANNING_DOCUMENT_TYPES.find((docType) => docType === raw)
}

/** @riviere-role http-response-formatter */
export function parseThreadAnchor(body: z.infer<typeof anchorSchema>): TextPassageAnchor {
  return {
    quote: body.quote,
    prefix: body.prefix,
    suffix: body.suffix,
    headingPath: body.headingPath,
  }
}

/** @riviere-role http-entrypoint */
export function createThreadsListEntrypoint(
  input: ThreadsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const docType = parseThreadDocumentTypeFilter(context.req.query('docType'))
    try {
      const result = await input.listCommentThreads.execute({
        epicSlug: slug.value,
        ...(docType === undefined ? {} : { docType }),
      })
      return okResponse(context, result.threads)
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createThreadCreateEntrypoint(
  input: ThreadsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const body = await readValidatedBody(context, createThreadBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.createCommentThread.execute({
        epicSlug: slug.value,
        docType: body.value.docType,
        anchor: parseThreadAnchor(body.value.anchor),
        body: body.value.body,
        ...(body.value.author === undefined ? {} : { author: body.value.author }),
      })
      return okResponse(context, result.thread)
    } catch (error) {
      if (error instanceof EpicNotFoundError) {
        return notFoundResponse(context, error.message)
      }
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createThreadReplyEntrypoint(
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
    const body = await readValidatedBody(context, replyBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.replyToCommentThread.execute({
        epicSlug: parameters.slug,
        threadId: parameters.threadId,
        body: body.value.body,
        author: body.value.author ?? 'human',
      })
      return okResponse(context, result.thread)
    } catch (error) {
      return threadFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createThreadResolveEntrypoint(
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
      const result = await input.resolveCommentThread.execute({
        epicSlug: parameters.slug,
        threadId: parameters.threadId,
      })
      return okResponse(context, result.thread)
    } catch (error) {
      return threadFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createThreadReopenEntrypoint(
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
      const result = await input.reopenCommentThread.execute({
        epicSlug: parameters.slug,
        threadId: parameters.threadId,
      })
      return okResponse(context, result.thread)
    } catch (error) {
      return threadFailureResponse(context, error)
    }
  }
}
