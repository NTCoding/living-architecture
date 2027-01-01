import { z } from 'zod'
import { PLANNING_DOCUMENT_TYPES, type PlanningDocumentType } from './planning-document'

/** @riviere-role published-language-enumeration */
export const PLANNING_STAGES = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
  'task-creation',
  'planning-complete',
] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningStage = (typeof PLANNING_STAGES)[number]

/**
 * What a person calls each stage.
 * @riviere-role published-language-enumeration
 */
export const PLANNING_STAGE_NAMES: Readonly<Record<PlanningStage, string>> = {
  'problem-definition': 'Problem definition',
  'solution-exploration': 'Solution exploration',
  prd: 'PRD',
  architecture: 'Architecture',
  dogfooding: 'Dogfooding',
  'delivery-planning': 'Delivery planning',
  'task-creation': 'Ticket creation',
  'planning-complete': 'Planning complete',
}

/** @riviere-role published-language-enumeration */
export const PLANNING_STAGE_RAIL_STATES = ['complete', 'current', 'locked'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningStageRailState = (typeof PLANNING_STAGE_RAIL_STATES)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_PREPARATIONS = ['questionnaire', 'first-draft', 'github-issues'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningPreparation = (typeof PLANNING_PREPARATIONS)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_WAITING_PARTIES = ['you', 'agent'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningWaitingParty = (typeof PLANNING_WAITING_PARTIES)[number]

/**
 * Every stage has a preparing phase and then a drafting phase. Preparing is the agent's turn: it
 * asks you a questionnaire, writes the first draft, or opens the GitHub issues of a stage that
 * writes no document. Drafting is your turn, and it ends when you approve what the agent prepared.
 *
 * @riviere-role published-language-union
 */
export type PlanningStagePhase =
  | {
      readonly status: 'preparing'
      readonly preparation: 'questionnaire'
      readonly waitingOn: 'you' | 'agent'
    }
  | {
      readonly status: 'preparing'
      readonly preparation: 'first-draft' | 'github-issues'
      readonly waitingOn: 'agent'
    }
  | { readonly status: 'drafting' }

/**
 * What the agent writes for the document of a stage: the questions the stage opens on, the questions
 * that follow from the answers and the draft.
 *
 * @riviere-role published-language-union
 */
export type PlanningStageMove = 'opening round' | 'follow-up round' | 'draft'

/** @riviere-role published-language-data-structure */
export interface PlanningStageDefinition {
  readonly stage: PlanningStage
  readonly ordinal: number
  readonly label: string
  readonly agentWork: string
  readonly produces: PlanningDocumentType | undefined
}

/** @riviere-role published-language-schema */
export interface PlanningStageRailRow {
  readonly stage: PlanningStage
  readonly ordinal: number
  readonly label: string
  readonly agentWork: string
  readonly state: PlanningStageRailState
  readonly documentType?: PlanningDocumentType | undefined
  readonly phase?: PlanningStagePhase | undefined
}

const planningStagePhaseSchema = z.union([
  z.object({
    status: z.literal('preparing'),
    preparation: z.literal('questionnaire'),
    waitingOn: z.enum(PLANNING_WAITING_PARTIES),
  }),
  z.object({
    status: z.literal('preparing'),
    preparation: z.enum(['first-draft', 'github-issues']),
    waitingOn: z.literal('agent'),
  }),
  z.object({ status: z.literal('drafting') }),
])

const planningStageRailRowSchema = z.object({
  stage: z.enum(PLANNING_STAGES),
  ordinal: z.number().int().positive(),
  label: z.string().min(1),
  agentWork: z.string().min(1),
  state: z.enum(PLANNING_STAGE_RAIL_STATES),
  documentType: z.enum(PLANNING_DOCUMENT_TYPES).optional(),
  phase: planningStagePhaseSchema.optional(),
})

/** @riviere-role published-language-parser */
export function parsePlanningStageRailRow(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningStageRailRow }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = planningStageRailRowSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
