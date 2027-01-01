import {
  EXECUTION_BOARD_COLUMNS,
  type ExecutionBoardColumn,
  type ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type {
  ExecutionBoard,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import { FinishedTickets } from './finished-tickets'

const COLUMN_LABELS: Readonly<Record<ExecutionBoardColumn, string>> = {
  queued: 'Not started',
  implementing: 'Implementing',
  'ai-review': 'AI review',
  'human-review': 'Your review',
}

/** @riviere-role value-object */
export class ExecutionBoardView {
  declare private readonly brand: 'ExecutionBoardView'

  private constructor(private readonly snapshot: ExecutionBoard) {}

  static fromSources(input: {
    readonly runs: readonly ExecutionRunSummary[]
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
    readonly ticketsToBuild: readonly TicketToBuild[]
    readonly issueTrackerUnavailableReason?: string | undefined
  }): ExecutionBoardView {
    const finishedTickets = FinishedTickets.fromTracker(input.tickets, input.changeRequests)
    const runsOfUnfinishedTickets = input.runs.filter(
      (run) => !finishedTickets.includes(run.issueNumber),
    )
    return new ExecutionBoardView({
      ticketsToBuild: input.ticketsToBuild,
      columns: EXECUTION_BOARD_COLUMNS.map((column) => ({
        column,
        label: COLUMN_LABELS[column],
        runs: runsOfUnfinishedTickets.filter((run) => run.boardColumn === column),
      })),
      ...(input.issueTrackerUnavailableReason === undefined
        ? {}
        : { issueTrackerUnavailableReason: input.issueTrackerUnavailableReason }),
    })
  }

  toSnapshot(): ExecutionBoard {
    return this.snapshot
  }
}
