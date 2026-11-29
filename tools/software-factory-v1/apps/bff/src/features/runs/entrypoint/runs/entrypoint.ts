import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import {
  type GetRunSpansAndTokens,
  type GetRunToolCalls,
  type GetRunTranscripts,
  type ListExecutionRuns,
} from '@software-factory/execution-telemetry-use-cases'
import { InvalidRunIdError } from '@software-factory/execution-telemetry-published-language'
import type { Context } from 'hono'
import {
  errorResponse,
  notFoundResponse,
  okResponse,
  readRequiredParameter,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface RunsEntrypointInput {
  readonly listExecutionRuns: ListExecutionRuns
  readonly getRunSpansAndTokens: GetRunSpansAndTokens
  readonly getRunToolCalls: GetRunToolCalls
  readonly getRunTranscripts: GetRunTranscripts
}

/** @riviere-role http-entrypoint */
export function createRunsListEntrypoint(
  input: RunsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    try {
      const epicSlug = context.req.query('epic')
      const result = await input.listExecutionRuns.execute(
        epicSlug === undefined ? {} : { epicSlug },
      )
      return okResponse(context, result.runs)
    } catch (error) {
      return unexpectedErrorResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createRunSpansEntrypoint(
  input: RunsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const runId = readRequiredParameter(context, 'runId')
    if (!runId.found) {
      return runId.response
    }
    try {
      const result = await input.getRunSpansAndTokens.execute({
        runId: runId.value,
      })
      return okResponse(context, result.spansAndTokens)
    } catch (error) {
      return telemetryFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createRunToolCallsEntrypoint(
  input: RunsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const runId = readRequiredParameter(context, 'runId')
    if (!runId.found) {
      return runId.response
    }
    try {
      const result = await input.getRunToolCalls.execute({ runId: runId.value })
      return okResponse(context, result.toolCalls)
    } catch (error) {
      return telemetryFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createRunTranscriptsEntrypoint(
  input: RunsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const runId = readRequiredParameter(context, 'runId')
    if (!runId.found) {
      return runId.response
    }
    const agentId = context.req.query('agentId')
    try {
      const result = await input.getRunTranscripts.execute(
        agentId === undefined ? { runId: runId.value } : { runId: runId.value, agentId },
      )
      return okResponse(context, result.transcripts)
    } catch (error) {
      return telemetryFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-response-formatter */
export function telemetryFailureResponse(context: Context, error: unknown): Response {
  if (error instanceof ExecutionRunNotFoundError) {
    return notFoundResponse(context, error.message)
  }
  if (error instanceof InvalidRunIdError) {
    return errorResponse(context, 400, 'invalid-run-id', error.message)
  }
  return unexpectedErrorResponse(context, error)
}
