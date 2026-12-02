import {
  projectExecutionBoard,
  type BoardSourcePort,
} from '@software-factory/kanban-boards-domain-model'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'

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
    const [tickets, changeRequests] = await Promise.all([
      this.source.listTicketsByNumbers(issueNumbers),
      this.source.listChangeRequestsForTickets(issueNumbers),
    ])
    return {
      board: projectExecutionBoard({ runs, tickets, changeRequests }),
    }
  }
}
