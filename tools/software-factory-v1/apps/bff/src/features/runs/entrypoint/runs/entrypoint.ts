import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import {
  ExecutionTelemetryLoader,
  GetRunSpansAndTokens,
  GetRunToolCalls,
  GetRunTranscripts,
  ListExecutionRuns,
  type RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import { InvalidRunIdError } from '@software-factory/execution-telemetry-published-language'
import type { GitHubCliIssueTrackerLoader } from '@software-factory/issue-tracking-use-cases'
import type { ListEpics } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { readRequiredParameter } from '../../../../infra/http/http-requests'
import {
  errorResponse,
  notFoundResponse,
  okResponse,
  unexpectedErrorResponse,
} from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface RunsEntrypointInput {
  readonly telemetry: RecordedRunLoader
  readonly listEpics: ListEpics
  readonly issueTracker: GitHubCliIssueTrackerLoader
}

/** @riviere-role http-entrypoint */
export function createRunsListEntrypoint(
  input: RunsEntrypointInput,
): (context: Context) => Promise<Response> {
  const listExecutionRuns = new ListExecutionRuns(
    new ExecutionTelemetryLoader({
      listRunSummaries: async () => (await input.telemetry.loadRunSummaries()).runs,
      attribution: {
        listEpics: async () => (await input.listEpics.execute({})).epics,
        listTicketsByNumbers: async (numbers) =>
          (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      },
    }),
  )
  return async (context) => {
    try {
      const epicSlug = context.req.query('epic')
      const result = await listExecutionRuns.execute(epicSlug === undefined ? {} : { epicSlug })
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
  const getRunSpansAndTokens = new GetRunSpansAndTokens(input.telemetry)
  return async (context) => {
    const runId = readRequiredParameter(context, 'runId')
    if (!runId.found) {
      return runId.response
    }
    try {
      const result = await getRunSpansAndTokens.execute({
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
  const getRunToolCalls = new GetRunToolCalls(input.telemetry)
  return async (context) => {
    const runId = readRequiredParameter(context, 'runId')
    if (!runId.found) {
      return runId.response
    }
    try {
      const result = await getRunToolCalls.execute({ runId: runId.value })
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
  const getRunTranscripts = new GetRunTranscripts(input.telemetry)
  return async (context) => {
    const runId = readRequiredParameter(context, 'runId')
    if (!runId.found) {
      return runId.response
    }
    const agentId = context.req.query('agentId')
    try {
      const result = await getRunTranscripts.execute(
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
