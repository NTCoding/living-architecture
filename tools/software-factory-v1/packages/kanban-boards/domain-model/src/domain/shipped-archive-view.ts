import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { FinishedTickets } from './finished-tickets'

/** @riviere-role value-object */
export class ShippedArchiveView {
  declare private readonly brand: 'ShippedArchiveView'

  private constructor(private readonly snapshot: ShippedArchive) {}

  static fromSources(input: {
    readonly epics: readonly EpicSummary[]
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
    readonly issueTrackerUnavailableReason?: string | undefined
  }): ShippedArchiveView {
    const finishedTickets = FinishedTickets.fromTracker(input.tickets, input.changeRequests)
    return new ShippedArchiveView({
      epics: input.epics
        .filter((epic) => epic.archiveState === 'shipped')
        .map((epic) => ({
          slug: epic.slug,
          code: epic.code,
          title: epic.title,
          summary: epic.summary,
          mergedTicketCount: finishedTickets.countAmong(epic.githubIssueNumbers),
          totalTicketCount: epic.githubIssueNumbers.length,
          updatedAt: epic.updatedAt,
        })),
      ...(input.issueTrackerUnavailableReason === undefined
        ? {}
        : { issueTrackerUnavailableReason: input.issueTrackerUnavailableReason }),
    })
  }

  limitedTo(epicCount: number): ShippedArchiveView {
    return new ShippedArchiveView({
      ...this.snapshot,
      epics: this.snapshot.epics.slice(0, epicCount),
    })
  }

  toSnapshot(): ShippedArchive {
    return this.snapshot
  }
}
