import type {
  ExecutionRunStatus,
  ExecutionRunSummary,
  ExecutionStepName,
} from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AllEpicsCard,
  AllEpicsColumn,
} from '@software-factory/kanban-boards-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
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
    const currentStep = this.currentStep()
    return {
      slug: this.epic.slug,
      code: this.epic.code,
      title: this.epic.title,
      summary: this.epic.summary,
      column: this.column(),
      stage: this.epic.stage,
      openThreadCount: this.epic.openThreadCount,
      mergedTicketCount: this.finishedTickets.countAmong(this.epic.githubIssueNumbers),
      totalTicketCount: this.epic.githubIssueNumbers.length,
      activeRunCount: this.activeRuns().length,
      needsAttention: this.activeRuns().some((run) => run.status === 'suspended'),
      ...(currentStep === undefined ? {} : { currentStep }),
      updatedAt: this.epic.updatedAt,
    }
  }

  /** A run of a finished ticket can't continue, so it isn't active whatever state it stopped in. */
  private activeRuns(): readonly ExecutionRunSummary[] {
    return this.runs.filter(
      (run) =>
        RUN_PROGRESS[run.status] === 'active' && !this.finishedTickets.includes(run.issueNumber),
    )
  }

  private currentStep(): ExecutionStepName | undefined {
    const active = this.activeRuns()
    const shown = active.find((run) => run.status === 'suspended') ?? active[0]
    if (shown !== undefined) {
      return shown.steps.at(-1)?.step
    }
    return this.changeRequests.some((changeRequest) => changeRequest.state === 'open')
      ? 'human-review'
      : undefined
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
