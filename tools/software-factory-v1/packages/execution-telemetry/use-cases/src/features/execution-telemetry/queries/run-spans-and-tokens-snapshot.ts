import type { RunSpansAndTokens } from '@software-factory/execution-telemetry-published-language'

/** @riviere-role query-model */
export interface OptionalRunSpansAndTokens {
  readonly spansAndTokens: RunSpansAndTokens | null
}
