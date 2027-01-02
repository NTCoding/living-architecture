import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

/** @riviere-role query-model */
export interface ExecutionRunSummariesSnapshot {
  readonly runs: readonly ExecutionRunSummary[]
}
