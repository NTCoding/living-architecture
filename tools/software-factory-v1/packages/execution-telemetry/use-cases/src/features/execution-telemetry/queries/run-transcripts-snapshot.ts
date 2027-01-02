import type { RunTranscripts } from '@software-factory/execution-telemetry-published-language'

/** @riviere-role query-model */
export interface OptionalRunTranscripts {
  readonly transcripts: RunTranscripts | null
}
