import {
  ExecutionRunReading,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import {
  ChangeRequestReading,
  type ChangeRequest,
} from '@software-factory/issue-tracking-published-language'
import type {
  AllEpicsCard,
  AllEpicsColumn,
} from '@software-factory/kanban-boards-published-language'
import {
  PlanningStagePhaseReading,
  type EpicSummary,
} from '@software-factory/planning-published-language'
import type { FinishedTickets } from './finished-tickets'

const RUN_PROGRESS: Readonly<Record<ExecutionRunStatus, 'waiting' | 'active' | 'ended'>> = {
  queued: 'waiting',
  running: 'active',
  suspended: 'active',
  completed: 'ended',
  failed: 'ended',
}

/** @riviere-role value-object */
export class AllEpicsCardView {
  declare private readonly brand: 'AllEpicsCardView'

  private constructor(
    private readonly epic: EpicSummary,
    private readonly runs: readonly ExecutionRunSummary[],
    private readonly changeRequests: readonly ChangeRequest[],
    private readonly finishedTickets: FinishedTickets,
  ) {}

  static fromEpic(
    epic: EpicSummary,
    delivery: {
      readonly runs: readonly ExecutionRunSummary[]
      readonly changeRequests: readonly ChangeRequest[]
      readonly finishedTickets: FinishedTickets
    },
  ): AllEpicsCardView {
    return new AllEpicsCardView(
      epic,
      delivery.runs.filter((run) => run.epicSlug === epic.slug),
      delivery.changeRequests.filter((changeRequest) =>
        changeRequest.linkedTicketNumbers.some((ticketNumber) =>
          epic.githubIssueNumbers.includes(ticketNumber),
        ),
      ),
      delivery.finishedTickets,
    )
  }

  column(): AllEpicsColumn {
    if (this.epic.stage !== 'planning-complete') {
      return 'planning'
    }
    if (this.hasUnfinishedRun() || this.hasOpenOrMergedChangeRequest()) {
      return 'in-progress'
    }
    return 'backlog'
  }

  toSnapshot(): AllEpicsCard {
    const request = PlanningStagePhaseReading.fromPhase(this.epic.phase).requestToPerson()
    return {
      slug: this.epic.slug,
      code: this.epic.code,
      title: this.epic.title,
      summary: this.epic.summary,
      column: this.column(),
      stage: this.epic.stage,
      ...(request === undefined ? {} : { request }),
      openThreadCount: this.epic.openThreadCount,
      mergedTicketCount: this.finishedTickets.countAmong(this.epic.githubIssueNumbers),
      totalTicketCount: this.epic.githubIssueNumbers.length,
      activeRunCount: this.runs.filter((run) => RUN_PROGRESS[run.status] === 'active').length,
      waitingTicketCount: this.waitingTicketNumbers().size,
      updatedAt: this.epic.updatedAt,
    }
  }

  private waitingTicketNumbers(): ReadonlySet<number> {
    const ownTickets = new Set(this.epic.githubIssueNumbers)
    return new Set([
      ...this.runs
        .filter((run) => ExecutionRunReading.fromSummary(run).waitsForPerson())
        .map((run) => run.issueNumber),
      ...this.changeRequests
        .filter((changeRequest) =>
          ChangeRequestReading.fromChangeRequest(changeRequest).isReadyForReview(),
        )
        .flatMap((changeRequest) => changeRequest.linkedTicketNumbers)
        .filter((ticketNumber) => ownTickets.has(ticketNumber)),
    ])
  }

  private hasUnfinishedRun(): boolean {
    return this.runs.some((run) => RUN_PROGRESS[run.status] !== 'ended')
  }

  private hasOpenOrMergedChangeRequest(): boolean {
    return this.changeRequests.some(
      (changeRequest) => changeRequest.state === 'open' || changeRequest.state === 'merged',
    )
  }
}
