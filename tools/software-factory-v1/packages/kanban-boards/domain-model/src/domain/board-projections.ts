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
  AllEpicsBoard,
  AllEpicsCard,
  AllEpicsColumn,
  ExecutionBoard,
  PlanningBoard,
  PlanningBoardCard,
  PlanningBoardColumn,
  PlanningBoardGrouping,
  ShippedArchive,
} from '@software-factory/kanban-boards-published-language'
import {
  PLANNING_STAGES,
  type EpicSummary,
  type PlanningStage,
} from '@software-factory/planning-published-language'

const STAGE_LABELS: Readonly<Record<PlanningStage, string>> = {
  'problem-definition': '01 Problem',
  'solution-exploration': '02 Exploration',
  prd: '03 PRD',
  architecture: '04 Architecture',
  dogfooding: '05 Dogfooding',
  'delivery-planning': '06 Delivery Plan',
  'task-creation': '07 Task Creation',
  'planning-complete': '08 Planning Complete',
}

const GROUPED_DEFINITIONS: readonly {
  readonly id: string
  readonly label: string
  readonly stages: readonly PlanningStage[]
}[] = [
  { id: 'discovery', label: 'Discovery', stages: ['problem-definition', 'solution-exploration'] },
  { id: 'prd', label: 'PRD', stages: ['prd'] },
  { id: 'architecture', label: 'Architecture', stages: ['architecture'] },
  { id: 'delivery', label: 'Delivery', stages: ['dogfooding', 'delivery-planning'] },
  { id: 'tasks', label: 'Tasks', stages: ['task-creation'] },
]

const EXECUTION_COLUMN_LABELS: Readonly<Record<ExecutionBoardColumn, string>> = {
  queued: 'Queued',
  implementing: 'Implementing',
  'ai-review': 'AI Review',
  'human-review': 'Human Review',
}

function classifyActiveEpicColumn(
  epic: EpicSummary,
  epicRuns: readonly ExecutionRunSummary[],
  epicChangeRequests: readonly ChangeRequest[],
): AllEpicsColumn {
  if (epic.stage !== 'planning-complete') {
    return 'planning'
  }
  const hasActiveRun = epicRuns.some(
    (run) => run.status === 'running' || run.status === 'suspended' || run.status === 'queued',
  )
  const hasChangeRequestActivity = epicChangeRequests.some(
    (cr) => cr.state === 'open' || cr.state === 'merged',
  )
  if (hasActiveRun || hasChangeRequestActivity) {
    return 'in-progress'
  }
  return 'backlog'
}

function countMergedTickets(
  issueNumbers: readonly number[],
  ticketByNumber: ReadonlyMap<number, TrackedTicket>,
  changeRequests: readonly ChangeRequest[],
): number {
  return issueNumbers.filter((issueNumber) => {
    const ticket = ticketByNumber.get(issueNumber)
    if (ticket?.state === 'closed') {
      return true
    }
    return changeRequests.some(
      (cr) => cr.state === 'merged' && cr.linkedTicketNumbers.includes(issueNumber),
    )
  }).length
}

function toPlanningCard(epic: EpicSummary): PlanningBoardCard {
  return {
    slug: epic.slug,
    code: epic.code,
    title: epic.title,
    summary: epic.summary,
    stage: epic.stage,
    openThreadCount: epic.openThreadCount,
    unreadAgentEditCount: epic.unreadAgentEditCount,
    updatedAt: epic.updatedAt,
  }
}

/** @riviere-role value-object */
export class AllEpicsBoardView {
  declare private readonly brand: 'AllEpicsBoardView'

  private constructor(private readonly snapshot: AllEpicsBoard) {}

  static fromSources(input: {
    readonly epics: readonly EpicSummary[]
    readonly runs: readonly ExecutionRunSummary[]
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  }): AllEpicsBoardView {
    const ticketByNumber = new Map(input.tickets.map((ticket) => [ticket.number, ticket]))
    const activeEpics = input.epics.filter((epic) => epic.archiveState === 'active')
    const cards: readonly AllEpicsCard[] = activeEpics.map((epic) => {
      const epicRuns = input.runs.filter((run) => run.epicSlug === epic.slug)
      const epicCrs = input.changeRequests.filter((cr) =>
        cr.linkedTicketNumbers.some((issueNumber) => epic.githubIssueNumbers.includes(issueNumber)),
      )
      const column = classifyActiveEpicColumn(epic, epicRuns, epicCrs)
      const anomalyRun = epicRuns.find((run) => run.hasAnomaly || run.status === 'suspended')
      return {
        slug: epic.slug,
        code: epic.code,
        title: epic.title,
        summary: epic.summary,
        column,
        stage: epic.stage,
        openThreadCount: epic.openThreadCount,
        mergedTicketCount: countMergedTickets(epic.githubIssueNumbers, ticketByNumber, epicCrs),
        totalTicketCount: epic.githubIssueNumbers.length,
        activeRunCount: epicRuns.filter(
          (run) => run.status === 'running' || run.status === 'suspended',
        ).length,
        hasAnomaly: anomalyRun !== undefined,
        ...(anomalyRun?.anomalySummary === undefined
          ? {}
          : { anomalyLabel: anomalyRun.anomalySummary }),
        updatedAt: epic.updatedAt,
      }
    })
    return new AllEpicsBoardView({
      planning: cards.filter((card) => card.column === 'planning'),
      backlog: cards.filter((card) => card.column === 'backlog'),
      inProgress: cards.filter((card) => card.column === 'in-progress'),
    })
  }

  toSnapshot(): AllEpicsBoard {
    return this.snapshot
  }
}

/** @riviere-role value-object */
export class PlanningBoardView {
  declare private readonly brand: 'PlanningBoardView'

  private constructor(private readonly snapshot: PlanningBoard) {}

  static fromEpics(
    epics: readonly EpicSummary[],
    grouping: PlanningBoardGrouping,
  ): PlanningBoardView {
    const active = epics.filter((epic) => epic.archiveState === 'active')
    const columns: readonly PlanningBoardColumn[] =
      grouping === '5-grouped'
        ? GROUPED_DEFINITIONS.map((group) => ({
            id: group.id,
            label: group.label,
            stages: group.stages,
            cards: active.filter((epic) => group.stages.includes(epic.stage)).map(toPlanningCard),
          }))
        : PLANNING_STAGES.map((stage) => ({
            id: stage,
            label: STAGE_LABELS[stage],
            stages: [stage],
            cards: active.filter((epic) => epic.stage === stage).map(toPlanningCard),
          }))
    return new PlanningBoardView({ grouping, columns })
  }

  toSnapshot(): PlanningBoard {
    return this.snapshot
  }
}

function collectFinishedTicketNumbers(
  tickets: readonly TrackedTicket[],
  changeRequests: readonly ChangeRequest[],
): ReadonlySet<number> {
  return new Set([
    ...tickets.filter((ticket) => ticket.state === 'closed').map((ticket) => ticket.number),
    ...changeRequests
      .filter((changeRequest) => changeRequest.state === 'merged')
      .flatMap((changeRequest) => changeRequest.linkedTicketNumbers),
  ])
}

/** @riviere-role value-object */
export class ExecutionBoardView {
  declare private readonly brand: 'ExecutionBoardView'

  private constructor(private readonly snapshot: ExecutionBoard) {}

  static fromSources(input: {
    readonly runs: readonly ExecutionRunSummary[]
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  }): ExecutionBoardView {
    const finishedTicketNumbers = collectFinishedTicketNumbers(input.tickets, input.changeRequests)
    const runsStillInProgress = input.runs.filter(
      (run) => !finishedTicketNumbers.has(run.issueNumber),
    )
    return new ExecutionBoardView({
      columns: EXECUTION_BOARD_COLUMNS.map((column) => ({
        column,
        label: EXECUTION_COLUMN_LABELS[column],
        runs: runsStillInProgress.filter((run) => run.boardColumn === column),
      })),
    })
  }

  toSnapshot(): ExecutionBoard {
    return this.snapshot
  }
}

/** @riviere-role value-object */
export class ShippedArchiveView {
  declare private readonly brand: 'ShippedArchiveView'

  private constructor(private readonly snapshot: ShippedArchive) {}

  static fromSources(input: {
    readonly epics: readonly EpicSummary[]
    readonly tickets: readonly TrackedTicket[]
    readonly changeRequests: readonly ChangeRequest[]
  }): ShippedArchiveView {
    const ticketByNumber = new Map(input.tickets.map((ticket) => [ticket.number, ticket]))
    return new ShippedArchiveView({
      epics: input.epics
        .filter((epic) => epic.archiveState === 'shipped')
        .map((epic) => ({
          slug: epic.slug,
          code: epic.code,
          title: epic.title,
          summary: epic.summary,
          mergedTicketCount: countMergedTickets(
            epic.githubIssueNumbers,
            ticketByNumber,
            input.changeRequests,
          ),
          totalTicketCount: epic.githubIssueNumbers.length,
          updatedAt: epic.updatedAt,
        })),
    })
  }

  toSnapshot(): ShippedArchive {
    return this.snapshot
  }
}
