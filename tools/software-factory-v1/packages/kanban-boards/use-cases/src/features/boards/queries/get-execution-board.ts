import {
  projectExecutionBoard,
  type BoardSourcePort,
} from '@software-factory/kanban-boards-domain-model'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

interface TrackerAnswers {
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role query-model-use-case-input */
export interface GetExecutionBoardInput {
  readonly epicSlug?: string
}

/** @riviere-role query-model */
export interface ExecutionBoardQueryModel {
  readonly board: ExecutionBoard
}

/** @riviere-role query-model-use-case */
export class GetExecutionBoard {
  constructor(private readonly source: BoardSourcePort) {}

  async execute(input: GetExecutionBoardInput): Promise<ExecutionBoardQueryModel> {
    const allRuns = await this.source.listExecutionRuns()
    const runs =
      input.epicSlug === undefined
        ? allRuns
        : allRuns.filter((run) => run.epicSlug === input.epicSlug)
    const issueNumbers = Array.from(new Set(runs.map((run) => run.issueNumber)))
    const trackerAnswers = await this.trackerAnswersFor(issueNumbers)
    return {
      board: projectExecutionBoard({ runs, ...trackerAnswers }),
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
