import type {
  ExecutionBoardColumn,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import type { PlanningStage } from '@software-factory/planning-published-language'

/** @riviere-role published-language-enumeration */
export const ALL_EPICS_COLUMNS = ['planning', 'backlog', 'in-progress'] as const

/** @riviere-role published-language-enumeration-type */
export type AllEpicsColumn = (typeof ALL_EPICS_COLUMNS)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_BOARD_GROUPINGS = ['5-grouped', '10-stage'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningBoardGrouping = (typeof PLANNING_BOARD_GROUPINGS)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_GROUPED_COLUMNS = [
  'discovery',
  'prd',
  'architecture',
  'delivery',
  'tasks',
] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningGroupedColumn = (typeof PLANNING_GROUPED_COLUMNS)[number]

/** @riviere-role published-language-data-structure */
export interface AllEpicsCard {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly column: AllEpicsColumn
  readonly stage: PlanningStage
  readonly openThreadCount: number
  readonly mergedTicketCount: number
  readonly totalTicketCount: number
  readonly activeRunCount: number
  readonly hasAnomaly: boolean
  readonly anomalyLabel?: string | undefined
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface AllEpicsBoard {
  readonly planning: readonly AllEpicsCard[]
  readonly backlog: readonly AllEpicsCard[]
  readonly inProgress: readonly AllEpicsCard[]
}

/** @riviere-role published-language-data-structure */
export interface PlanningBoardCard {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly openThreadCount: number
  readonly unreadAgentEditCount: number
  readonly updatedAt: string
}

/** @riviere-role published-language-data-structure */
export interface PlanningBoardColumn {
  readonly id: string
  readonly label: string
  readonly stages: readonly PlanningStage[]
  readonly cards: readonly PlanningBoardCard[]
}

/** @riviere-role published-language-schema */
export interface PlanningBoard {
  readonly grouping: PlanningBoardGrouping
  readonly columns: readonly PlanningBoardColumn[]
}

/** @riviere-role published-language-data-structure */
export interface ExecutionBoardColumnGroup {
  readonly column: ExecutionBoardColumn
  readonly label: string
  readonly runs: readonly ExecutionRunSummary[]
}

/** @riviere-role published-language-schema */
export interface ExecutionBoard {
  readonly columns: readonly ExecutionBoardColumnGroup[]
}

/** @riviere-role published-language-data-structure */
export interface ShippedEpicEntry {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly mergedTicketCount: number
  readonly totalTicketCount: number
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface ShippedArchive {
  readonly epics: readonly ShippedEpicEntry[]
}
