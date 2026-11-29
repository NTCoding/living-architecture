import {
  projectShippedArchive,
  type BoardSourcePort,
} from '@software-factory/kanban-boards-domain-model'
import type { ShippedArchive } from '@software-factory/kanban-boards-published-language'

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
    const [tickets, changeRequests] = await Promise.all([
      this.source.listTicketsByNumbers(shippedNumbers),
      this.source.listChangeRequestsForTickets(shippedNumbers),
    ])
    const archive = projectShippedArchive({ epics, tickets, changeRequests })
    return {
      archive: input.limit === undefined ? archive : { epics: archive.epics.slice(0, input.limit) },
    }
  }
}
