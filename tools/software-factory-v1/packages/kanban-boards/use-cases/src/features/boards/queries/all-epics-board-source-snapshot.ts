import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role query-model */
export interface AllEpicsBoardSourceSnapshot {
  readonly epics: readonly EpicSummary[]
  readonly runs: readonly ExecutionRunSummary[]
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
  readonly issueTrackerUnavailableReason?: string | undefined
}
