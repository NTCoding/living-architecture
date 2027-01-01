import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { AllEpicsCardView } from './all-epics-card-view'
import { FinishedTickets } from './finished-tickets'

/** @riviere-role value-object */
export class AllEpicsBoardView {
  declare private readonly brand: 'AllEpicsBoardView'

  private constructor(private readonly snapshot: AllEpicsBoard) {}

  static fromSources(input: {
    readonly epics: readonly EpicSummary[]
    readonly runs: readonly ExecutionRunSummary[]
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
    readonly issueTrackerUnavailableReason?: string | undefined
  }): AllEpicsBoardView {
    const finishedTickets = FinishedTickets.fromTracker(input.tickets, input.changeRequests)
    const cards = input.epics
      .filter((epic) => epic.archiveState === 'active')
      .map((epic) =>
        AllEpicsCardView.fromEpic(epic, {
          runs: input.runs,
          changeRequests: input.changeRequests,
          finishedTickets,
        }).toSnapshot(),
      )
    return new AllEpicsBoardView({
      planning: cards.filter((card) => card.column === 'planning'),
      backlog: cards.filter((card) => card.column === 'backlog'),
      inProgress: cards.filter((card) => card.column === 'in-progress'),
      ...(input.issueTrackerUnavailableReason === undefined
        ? {}
        : { issueTrackerUnavailableReason: input.issueTrackerUnavailableReason }),
    })
  }

  toSnapshot(): AllEpicsBoard {
    return this.snapshot
  }
}
