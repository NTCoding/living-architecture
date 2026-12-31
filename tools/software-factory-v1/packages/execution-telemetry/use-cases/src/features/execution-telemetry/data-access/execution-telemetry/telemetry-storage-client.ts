import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role data-access-model */
export interface TelemetryStorageClient {
  listRunSummaries(): Promise<readonly ExecutionRunSummary[]>
  getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null>
  getRunToolCalls(runId: string): Promise<RunToolCalls | null>
  getRunTranscripts(runId: string): Promise<RunTranscripts | null>
}
