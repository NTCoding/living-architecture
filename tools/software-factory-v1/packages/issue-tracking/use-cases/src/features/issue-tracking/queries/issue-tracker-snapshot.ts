import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/** @riviere-role query-model */
export interface TrackedTicketsSnapshot {
  readonly tickets: readonly TrackedTicket[]
}

/** @riviere-role query-model */
export interface ChangeRequestsSnapshot {
  readonly changeRequests: readonly ChangeRequest[]
}
