import { ExecutionBoardView, TicketsToBuild } from '@software-factory/kanban-boards-domain-model'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import type { BoardSourceLoader } from '../data-access/boards/board-source-loader'
import type { TicketsToBuildLoader } from '../data-access/boards/tickets-to-build-loader'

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
  constructor(
    private readonly loader: BoardSourceLoader,
    private readonly ticketsToBuildLoader: TicketsToBuildLoader,
  ) {}

  async execute(input: GetExecutionBoardInput): Promise<ExecutionBoardQueryModel> {
    const [sources, ticketSources] = await Promise.all([
      this.loader.loadExecutionBoard(input.epicSlug),
      this.ticketsToBuildLoader.load(input.epicSlug),
    ])
    const issueTrackerUnavailableReason =
      ticketSources.issueTrackerUnavailableReason ?? sources.issueTrackerUnavailableReason
    const ticketsToBuild = TicketsToBuild.fromSources({ ...ticketSources, runs: sources.runs })
    return {
      board: ExecutionBoardView.fromSources({
        ...sources,
        ticketsToBuild: ticketsToBuild.toSnapshot(),
        issueTrackerUnavailableReason,
      }).toSnapshot(),
    }
  }
}
