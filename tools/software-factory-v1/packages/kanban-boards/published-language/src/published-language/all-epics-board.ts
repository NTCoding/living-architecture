import {
  PLANNING_REQUESTS,
  PLANNING_STAGES,
  type PlanningRequest,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { z } from 'zod'

/** @riviere-role published-language-enumeration */
export const ALL_EPICS_COLUMNS = ['planning', 'backlog', 'in-progress'] as const

/** @riviere-role published-language-enumeration-type */
export type AllEpicsColumn = (typeof ALL_EPICS_COLUMNS)[number]

/** @riviere-role published-language-data-structure */
export interface AllEpicsCard {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly column: AllEpicsColumn
  readonly stage: PlanningStage
  /** What the current stage needs from the person, if anything. */
  readonly request?: PlanningRequest | undefined
  readonly openThreadCount: number
  readonly mergedTicketCount: number
  readonly totalTicketCount: number
  readonly activeRunCount: number
  /** The tickets that can't go on without the person. */
  readonly waitingTicketCount: number
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface AllEpicsBoard {
  readonly planning: readonly AllEpicsCard[]
  readonly backlog: readonly AllEpicsCard[]
  readonly inProgress: readonly AllEpicsCard[]
  /** Why GitHub gave no answer. The tickets and the pull requests are missing then. */
  readonly issueTrackerUnavailableReason?: string | undefined
}

const allEpicsCardSchema = z.object({
  slug: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  column: z.enum(ALL_EPICS_COLUMNS),
  stage: z.enum(PLANNING_STAGES),
  request: z.enum(PLANNING_REQUESTS).optional(),
  openThreadCount: z.number().int().nonnegative(),
  mergedTicketCount: z.number().int().nonnegative(),
  totalTicketCount: z.number().int().nonnegative(),
  activeRunCount: z.number().int().nonnegative(),
  waitingTicketCount: z.number().int().nonnegative(),
  updatedAt: z.string().min(1),
})

const allEpicsBoardSchema = z.object({
  planning: z.array(allEpicsCardSchema),
  backlog: z.array(allEpicsCardSchema),
  inProgress: z.array(allEpicsCardSchema),
  issueTrackerUnavailableReason: z.string().min(1).optional(),
})

/** @riviere-role published-language-parser */
export function parseAllEpicsBoard(
  value: unknown,
):
  | { readonly success: true; readonly data: AllEpicsBoard }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = allEpicsBoardSchema.safeParse(value)
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    }
  }
  return { success: true, data: parsed.data }
}
