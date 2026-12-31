import type { RunToolCalls } from '@software-factory/execution-telemetry-published-language'

/** @riviere-role query-model */
export interface OptionalRunToolCalls {
  readonly toolCalls: RunToolCalls | null
}
