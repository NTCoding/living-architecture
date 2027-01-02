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
  queued: 'Queued',
  implementing: 'Implementing',
  'ai-review': 'AI Review',
  'human-review': 'Your Review',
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
        runs: suspendedFirst(runsOfUnfinishedTickets.filter((run) => run.boardColumn === column)),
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

/** A suspended run does nothing until a person answers it, so the person has to see it first. */
function suspendedFirst(runs: readonly ExecutionRunSummary[]): readonly ExecutionRunSummary[] {
  return [
    ...runs.filter((run) => run.status === 'suspended'),
    ...runs.filter((run) => run.status !== 'suspended'),
  ]
}
