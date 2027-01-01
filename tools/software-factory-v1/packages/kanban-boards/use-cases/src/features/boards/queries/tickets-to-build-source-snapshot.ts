import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { BoardDeliverable } from './tickets-to-build-sources'

/** @riviere-role query-model */
export interface TicketsToBuildSourceSnapshot {
  /** The plans of the epics that are ready to build, with the epic planned first at the start. */
  readonly deliveryPlans: readonly {
    readonly epicSlug: string
    readonly epicCode: string
    readonly epicTitle: string
    readonly issueNumbers: readonly number[]
    readonly deliverables: readonly BoardDeliverable[]
  }[]
  readonly openTickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
  readonly issueTrackerUnavailableReason?: string | undefined
}
