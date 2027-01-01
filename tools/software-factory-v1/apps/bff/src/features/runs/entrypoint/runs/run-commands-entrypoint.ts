import {
  RUN_WORKS,
  THINKING_LEVELS,
  type RunReplyRequest,
  type RunRequest,
  type UsableModels,
} from '@software-factory/execution-telemetry-published-language'
import type { Context } from 'hono'
import { z } from 'zod'
import { readValidatedBody } from '../../../../infra/http/http-requests'
import {
  conflictResponse,
  okResponse,
  readOnlyResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface RunCommandsEntrypointInput {
  readonly startRun: (request: RunRequest) => Promise<{
    readonly refusal?: string | undefined
    /** What the person has to do because it failed after the run started. */
    readonly notice?: string | undefined
  }>
  readonly replyToRun: (
    request: RunReplyRequest,
  ) => Promise<{ readonly refusal?: string | undefined }>
  readonly listModels: () => Promise<
    | (UsableModels & { readonly status: 'listed' })
    | { readonly status: 'refused'; readonly refusal: string }
  >
  readonly readOnly: boolean
}

const numberSchema = z.number().int().positive()

/** A provider and its model, such as "opencode-go/deepseek". */
const modelSchema = z.string().regex(/^[\w.-]+\/\S+$/u, 'must be written as provider/model')

const textSchema = z.string().trim().min(1)

const runRequestSchema: z.ZodType<RunRequest> = z.object({
  work: z.enum(RUN_WORKS),
  number: numberSchema,
  settings: z.object({
    model: modelSchema,
    observerModel: modelSchema,
    thinking: z.enum(THINKING_LEVELS),
  }),
  approvals: z.object({ plan: z.boolean(), fixes: z.boolean() }),
})

const replySchema: z.ZodType<RunReplyRequest> = z.object({
  seen: z.object({
    number: numberSchema,
    runId: z.string().min(1),
    version: z.string().min(1).optional(),
  }),
  reply: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('approve') }),
    z.object({ kind: z.literal('answer'), text: textSchema, conversation: numberSchema }),
    z.object({ kind: z.literal('continue') }),
    z.object({ kind: z.literal('skip') }),
  ]),
})

/** @riviere-role http-entrypoint */
export function createStartRunEntrypoint(
  input: RunCommandsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const request = await readValidatedBody(context, runRequestSchema)
    if (!request.valid) {
      return request.response
    }
    try {
      const { refusal, notice } = await input.startRun(request.value)
      return refusal === undefined
        ? okResponse(context, { notice })
        : conflictResponse(context, refusal)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createReplyToRunEntrypoint(
  input: RunCommandsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const request = await readValidatedBody(context, replySchema)
    if (!request.valid) {
      return request.response
    }
    try {
      const { refusal } = await input.replyToRun(request.value)
      return refusal === undefined ? okResponse(context, {}) : conflictResponse(context, refusal)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createUsableModelsEntrypoint(
  input: Pick<RunCommandsEntrypointInput, 'listModels'>,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const answer = await input.listModels()
      return answer.status === 'listed'
        ? okResponse(context, { models: answer.models })
        : conflictResponse(context, answer.refusal)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}
