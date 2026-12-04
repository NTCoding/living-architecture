import {
  projectAllEpicsBoard,
  type BoardSourcePort,
} from '@software-factory/kanban-boards-domain-model'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

interface TrackerAnswers {
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-use-case-input */
export interface GetAllEpicsBoardInput {
  readonly epicSlugs?: readonly string[]
}

/** @riviere-role query-model */
export interface AllEpicsBoardQueryModel {
  readonly board: AllEpicsBoard
}

/** @riviere-role query-model-use-case */
export class GetAllEpicsBoard {
  constructor(private readonly source: BoardSourcePort) {}

  async execute(input: GetAllEpicsBoardInput): Promise<AllEpicsBoardQueryModel> {
    const [allEpics, runs] = await Promise.all([
      this.source.listEpicSummaries(),
      this.source.listExecutionRuns(),
    ])
    const epics =
      input.epicSlugs === undefined
        ? allEpics
        : allEpics.filter((epic) => input.epicSlugs?.includes(epic.slug) === true)
    const issueNumbers = Array.from(new Set(epics.flatMap((epic) => epic.githubIssueNumbers)))
    const trackerAnswers = await this.trackerAnswersFor(issueNumbers)
    return {
      board: projectAllEpicsBoard({ epics, runs, ...trackerAnswers }),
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
