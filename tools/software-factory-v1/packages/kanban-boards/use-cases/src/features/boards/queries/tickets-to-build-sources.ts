import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'

/** @riviere-role query-model-value */
export interface BoardDeliverable {
  readonly code: string
  readonly title: string
  readonly issueNumber?: number | undefined
  readonly dependsOn: readonly string[]
}

/** @riviere-role query-model-value */
export interface TicketsToBuildSources {
  listEpicSummaries(): Promise<readonly EpicSummary[]>
  listDeliverables(epicSlug: string): Promise<readonly BoardDeliverable[]>
  listOpenTickets(): Promise<readonly TrackedTicket[]>
  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]>
}
