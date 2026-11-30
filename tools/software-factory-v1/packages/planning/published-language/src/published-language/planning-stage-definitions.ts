import type { PlanningDocumentType, PlanningStage } from './planning-enums'

/** @riviere-role published-language-enumeration */
export const PLANNING_HUMAN_GATES = [
  'conversation-and-approval',
  'conversation',
  'approval',
  'none',
] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningHumanGate = (typeof PLANNING_HUMAN_GATES)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_STAGE_RAIL_STATES = ['complete', 'current', 'locked'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningStageRailState = (typeof PLANNING_STAGE_RAIL_STATES)[number]

/** @riviere-role published-language-union */
export type PlanningStageWait =
  | { readonly status: 'nothing' }
  | { readonly status: 'artefact-missing'; readonly documentType: PlanningDocumentType }
  | { readonly status: 'answers'; readonly documentType: PlanningDocumentType }
  | { readonly status: 'review'; readonly documentType: PlanningDocumentType }
  | { readonly status: 'approval'; readonly documentType: PlanningDocumentType }

/** @riviere-role published-language-data-structure */
export interface PlanningStageDefinition {
  readonly stage: PlanningStage
  readonly ordinal: number
  readonly label: string
  readonly agentWork: string
  readonly humanGate: PlanningHumanGate
  readonly produces: PlanningDocumentType | undefined
  readonly returnsTo: readonly PlanningStage[]
}

/** @riviere-role published-language-schema */
export interface PlanningStageRailRow {
  readonly stage: PlanningStage
  readonly ordinal: number
  readonly label: string
  readonly agentWork: string
  readonly state: PlanningStageRailState
  readonly humanGate: PlanningHumanGate
  readonly documentType?: PlanningDocumentType | undefined
  readonly waiting: PlanningStageWait
  readonly returnsTo: readonly PlanningStage[]
}
