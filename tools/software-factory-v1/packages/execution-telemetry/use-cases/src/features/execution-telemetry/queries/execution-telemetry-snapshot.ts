import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role query-model-value */
export interface TelemetryAttributionEpic {
  readonly slug: string
  readonly githubIssueNumbers: readonly number[]
}

/** @riviere-role query-model-value */
export interface TelemetryAttributionTicket {
  readonly number: number
  readonly title: string
  readonly url: string
}

/** @riviere-role query-model-value */
export interface TelemetryAttributionSources {
  listEpics(): Promise<readonly TelemetryAttributionEpic[]>
  listTicketsByNumbers(
    issueNumbers: readonly number[],
  ): Promise<readonly TelemetryAttributionTicket[]>
}

/** @riviere-role query-model-value */
export interface ExecutionTelemetrySources {
  listRunSummaries(): Promise<readonly ExecutionRunSummary[]>
  readonly attribution?: TelemetryAttributionSources | undefined
}

/** @riviere-role query-model-value */
export interface RunSummaryReader {
  loadRunSummaries(): Promise<ExecutionRunSummariesSnapshot>
}

/** @riviere-role query-model-value */
export interface RunSpansReader {
  loadRunSpansAndTokens(runId: string): Promise<OptionalRunSpansAndTokens>
}

/** @riviere-role query-model-value */
export interface RunToolCallsReader {
  loadRunToolCalls(runId: string): Promise<OptionalRunToolCalls>
}

/** @riviere-role query-model-value */
export interface RunTranscriptsReader {
  loadRunTranscripts(runId: string, agentId?: string): Promise<OptionalRunTranscripts>
}

/** @riviere-role query-model-value */
export interface ExecutionTelemetryReader {
  loadRunSummaries(): Promise<ExecutionRunSummariesSnapshot>
  loadRunSpansAndTokens(runId: string): Promise<OptionalRunSpansAndTokens>
  loadRunToolCalls(runId: string): Promise<OptionalRunToolCalls>
  loadRunTranscripts(runId: string, agentId?: string): Promise<OptionalRunTranscripts>
}

/** @riviere-role query-model */
export interface ExecutionRunSummariesSnapshot {
  readonly runs: readonly ExecutionRunSummary[]
}

/** @riviere-role query-model */
export interface OptionalRunSpansAndTokens {
  readonly spansAndTokens: RunSpansAndTokens | null
}

/** @riviere-role query-model */
export interface OptionalRunToolCalls {
  readonly toolCalls: RunToolCalls | null
}

/** @riviere-role query-model */
export interface OptionalRunTranscripts {
  readonly transcripts: RunTranscripts | null
}
