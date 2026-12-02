import {
  EXECUTION_BOARD_COLUMNS,
  parseExecutionRunSummary,
  type ExecutionBoardColumn,
  type ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import { PLANNING_STAGES, type PlanningStage } from '@software-factory/planning-published-language'
import { z } from 'zod'

/** @riviere-role published-language-enumeration */
export const ALL_EPICS_COLUMNS = ['planning', 'backlog', 'in-progress'] as const

/** @riviere-role published-language-enumeration-type */
export type AllEpicsColumn = (typeof ALL_EPICS_COLUMNS)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_BOARD_GROUPINGS = ['5-grouped', 'stage-by-stage'] as const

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

const allEpicsCardSchema = z.object({
  slug: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  column: z.enum(ALL_EPICS_COLUMNS),
  stage: z.enum(PLANNING_STAGES),
  openThreadCount: z.number().int().nonnegative(),
  mergedTicketCount: z.number().int().nonnegative(),
  totalTicketCount: z.number().int().nonnegative(),
  activeRunCount: z.number().int().nonnegative(),
  hasAnomaly: z.boolean(),
  anomalyLabel: z.string().optional(),
  updatedAt: z.string().min(1),
})

const allEpicsBoardSchema = z.object({
  planning: z.array(allEpicsCardSchema),
  backlog: z.array(allEpicsCardSchema),
  inProgress: z.array(allEpicsCardSchema),
})

const planningBoardCardSchema = z.object({
  slug: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  stage: z.enum(PLANNING_STAGES),
  openThreadCount: z.number().int().nonnegative(),
  unreadAgentEditCount: z.number().int().nonnegative(),
  updatedAt: z.string().min(1),
})

const planningBoardSchema = z.object({
  grouping: z.enum(PLANNING_BOARD_GROUPINGS),
  columns: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      stages: z.array(z.enum(PLANNING_STAGES)),
      cards: z.array(planningBoardCardSchema),
    }),
  ),
})

const executionBoardSchema = z.object({
  columns: z.array(
    z.object({
      column: z.enum(EXECUTION_BOARD_COLUMNS),
      label: z.string().min(1),
      runs: z.array(z.unknown()),
    }),
  ),
})

const shippedArchiveSchema = z.object({
  epics: z.array(
    z.object({
      slug: z.string().min(1),
      code: z.string().min(1),
      title: z.string().min(1),
      summary: z.string(),
      mergedTicketCount: z.number().int().nonnegative(),
      totalTicketCount: z.number().int().nonnegative(),
      updatedAt: z.string().min(1),
    }),
  ),
})

function issuesOf(error: z.ZodError): readonly string[] {
  return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
}

/** @riviere-role published-language-parser */
export function parseAllEpicsBoard(
  value: unknown,
):
  | { readonly success: true; readonly data: AllEpicsBoard }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = allEpicsBoardSchema.safeParse(value)
  if (!parsed.success) {
    return { success: false, issues: issuesOf(parsed.error) }
  }
  return { success: true, data: parsed.data }
}

/** @riviere-role published-language-parser */
export function parsePlanningBoard(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningBoard }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = planningBoardSchema.safeParse(value)
  if (!parsed.success) {
    return { success: false, issues: issuesOf(parsed.error) }
  }
  return { success: true, data: parsed.data }
}

/** @riviere-role published-language-parser */
export function parseExecutionBoard(
  value: unknown,
):
  | { readonly success: true; readonly data: ExecutionBoard }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = executionBoardSchema.safeParse(value)
  if (!parsed.success) {
    return { success: false, issues: issuesOf(parsed.error) }
  }
  const runIssues: string[] = []
  const columns = parsed.data.columns.map((group) => ({
    column: group.column,
    label: group.label,
    runs: group.runs.flatMap((run, index) => {
      const parsedRun = parseExecutionRunSummary(run)
      if (parsedRun.success) {
        return [parsedRun.data]
      }
      runIssues.push(`columns.${group.column}.runs.${String(index)}`)
      return []
    }),
  }))
  if (runIssues.length === 0) {
    return { success: true, data: { columns } }
  }
  return { success: false, issues: runIssues }
}

/** @riviere-role published-language-parser */
export function parseShippedArchive(
  value: unknown,
):
  | { readonly success: true; readonly data: ShippedArchive }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = shippedArchiveSchema.safeParse(value)
  if (!parsed.success) {
    return { success: false, issues: issuesOf(parsed.error) }
  }
  return { success: true, data: parsed.data }
}
