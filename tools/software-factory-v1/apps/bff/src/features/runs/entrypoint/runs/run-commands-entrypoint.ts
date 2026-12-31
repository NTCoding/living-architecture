import {
  RUN_WORKS,
  THINKING_LEVELS,
  type RunReply,
  type RunRequest,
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
    number: number,
    reply: RunReply,
  ) => Promise<{ readonly refusal?: string | undefined }>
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
  approvals: z.boolean(),
})

const replySchema: z.ZodType<{ readonly number: number; readonly reply: RunReply }> = z.object({
  number: numberSchema,
  reply: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('approve') }),
    z.object({ kind: z.literal('change'), text: textSchema }),
    z.object({ kind: z.literal('answer'), text: textSchema }),
    z.object({ kind: z.literal('continue') }),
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
    const body = await readValidatedBody(context, replySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const { refusal } = await input.replyToRun(body.value.number, body.value.reply)
      return refusal === undefined ? okResponse(context, {}) : conflictResponse(context, refusal)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}
