import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'

/** @riviere-role query-model */
export interface TrackedTicketsSnapshot {
  readonly tickets: readonly TrackedTicket[]
}
