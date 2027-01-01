import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role query-model */
export interface ShippedArchiveSourceSnapshot {
  readonly epics: readonly EpicSummary[]
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
  readonly issueTrackerUnavailableReason?: string | undefined
}
