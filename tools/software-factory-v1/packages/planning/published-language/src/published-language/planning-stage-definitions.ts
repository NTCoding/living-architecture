import type { PlanningDocumentType, PlanningStage } from './planning-enums'

/** @riviere-role published-language-enumeration */
export const PLANNING_STAGE_RAIL_STATES = ['complete', 'current', 'locked'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningStageRailState = (typeof PLANNING_STAGE_RAIL_STATES)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_PREPARATIONS = ['questionnaire', 'first-draft'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningPreparation = (typeof PLANNING_PREPARATIONS)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_WAITING_PARTIES = ['you', 'agent'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningWaitingParty = (typeof PLANNING_WAITING_PARTIES)[number]

/**
 * Every stage has a preparing phase and then a drafting phase. Preparing is the agent's turn:
 * it either asks you a questionnaire or writes the first draft straight away. Drafting is your
 * turn on that stage's one document, and it ends when you approve the draft.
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
      readonly preparation: 'first-draft'
      readonly waitingOn: 'agent'
    }
  | { readonly status: 'drafting' }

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
