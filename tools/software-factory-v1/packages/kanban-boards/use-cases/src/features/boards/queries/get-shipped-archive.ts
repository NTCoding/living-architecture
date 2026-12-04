import {
  projectShippedArchive,
  type BoardSourcePort,
} from '@software-factory/kanban-boards-domain-model'
import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

interface TrackerAnswers {
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-use-case-input */
export interface GetShippedArchiveInput {
  readonly limit?: number
}

/** @riviere-role query-model */
export interface ShippedArchiveQueryModel {
  readonly archive: ShippedArchive
}

/** @riviere-role query-model-use-case */
export class GetShippedArchive {
  constructor(private readonly source: BoardSourcePort) {}

  async execute(input: GetShippedArchiveInput): Promise<ShippedArchiveQueryModel> {
    const epics = await this.source.listEpicSummaries()
    const shippedNumbers = Array.from(
      new Set(
        epics
          .filter((epic) => epic.archiveState === 'shipped')
          .flatMap((epic) => epic.githubIssueNumbers),
      ),
    )
    const { tickets, changeRequests } = await this.trackerAnswersFor(shippedNumbers)
    const archive = projectShippedArchive({ epics, tickets, changeRequests })
    return {
      archive: input.limit === undefined ? archive : { epics: archive.epics.slice(0, input.limit) },
    }
  }

  private async trackerAnswersFor(issueNumbers: readonly number[]): Promise<TrackerAnswers> {
    if (issueNumbers.length === 0) {
      return { tickets: [], changeRequests: [] }
    }
    const [tickets, changeRequests] = await Promise.all([
      this.source.listTicketsByNumbers(issueNumbers),
      this.source.listChangeRequestsForTickets(issueNumbers),
    ])
    return { tickets, changeRequests }
  }
}
