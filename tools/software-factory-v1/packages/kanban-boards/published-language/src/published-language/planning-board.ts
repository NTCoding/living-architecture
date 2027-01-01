import {
  PLANNING_REQUESTS,
  PLANNING_STAGES,
  type PlanningRequest,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { z } from 'zod'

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
export interface PlanningBoardCard {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  /** What the stage needs from the person, if anything. */
  readonly request?: PlanningRequest | undefined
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

const planningBoardCardSchema = z.object({
  slug: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  stage: z.enum(PLANNING_STAGES),
  request: z.enum(PLANNING_REQUESTS).optional(),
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

/** @riviere-role published-language-parser */
export function parsePlanningBoard(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningBoard }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = planningBoardSchema.safeParse(value)
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    }
  }
  return { success: true, data: parsed.data }
}
