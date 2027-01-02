import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'

/** @riviere-role query-model */
export interface ChangeRequestsSnapshot {
  readonly changeRequests: readonly ChangeRequest[]
}
