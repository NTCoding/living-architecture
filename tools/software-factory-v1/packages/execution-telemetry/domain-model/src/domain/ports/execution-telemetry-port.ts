import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

/**
 * @riviere-role domain-port
 * @riviere-role-justification Read-only telemetry boundary separating progressive-disclosure workflow queries from fixture and Mastra SQLite storage adapters.
 */
export interface ExecutionTelemetryPort {
  listRunSummaries(): Promise<readonly ExecutionRunSummary[]>
  getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null>
  getRunToolCalls(runId: string): Promise<RunToolCalls | null>
  getRunTranscripts(runId: string, agentId?: string): Promise<RunTranscripts | null>
}
