import {
  PLANNING_GROUPED_COLUMNS,
  type PlanningBoard,
  type PlanningBoardColumn,
  type PlanningBoardGrouping,
  type PlanningGroupedColumn,
} from '@software-factory/kanban-boards-published-language'
import {
  PLANNING_STAGE_NAMES,
  PLANNING_STAGES,
  type EpicSummary,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { PlanningBoardCardView } from './planning-board-card-view'

const GROUPED_COLUMNS: Readonly<
  Record<
    PlanningGroupedColumn,
    { readonly label: string; readonly stages: readonly PlanningStage[] }
  >
> = {
  discovery: { label: 'Discovery', stages: ['problem-definition', 'solution-exploration'] },
  prd: { label: 'PRD', stages: ['prd'] },
  architecture: { label: 'Architecture', stages: ['architecture'] },
  delivery: { label: 'Delivery', stages: ['dogfooding', 'delivery-planning'] },
  tasks: { label: 'Tickets', stages: ['task-creation'] },
}

const COLUMNS_BY_GROUPING: Readonly<
  Record<PlanningBoardGrouping, readonly Omit<PlanningBoardColumn, 'cards'>[]>
> = {
  '5-grouped': PLANNING_GROUPED_COLUMNS.map((column) => ({
    id: column,
    ...GROUPED_COLUMNS[column],
  })),
  'stage-by-stage': PLANNING_STAGES.filter((stage) => stage !== 'planning-complete').map(
    (stage, index) => ({
      id: stage,
      label: `${String(index + 1)}. ${PLANNING_STAGE_NAMES[stage]}`,
      stages: [stage],
    }),
  ),
}

/** @riviere-role value-object */
export class PlanningBoardView {
  declare private readonly brand: 'PlanningBoardView'

  private constructor(private readonly snapshot: PlanningBoard) {}

  static fromEpics(
    epics: readonly EpicSummary[],
    grouping: PlanningBoardGrouping,
  ): PlanningBoardView {
    const cards = epics
      .filter((epic) => epic.archiveState === 'active')
      .map((epic) => PlanningBoardCardView.fromEpic(epic))
    return new PlanningBoardView({
      grouping,
      columns: COLUMNS_BY_GROUPING[grouping].map((column) => ({
        ...column,
        cards: cards
          .filter((card) => card.isInOneOf(column.stages))
          .map((card) => card.toSnapshot()),
      })),
    })
  }

  toSnapshot(): PlanningBoard {
    return this.snapshot
  }
}
