/** @riviere-role published-language-enumeration */
export const EXECUTION_STEP_NAMES = [
  'setup',
  'plan',
  'implement',
  'create-pr',
  'ai-review',
  'human-review',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionStepName = (typeof EXECUTION_STEP_NAMES)[number]

/** @riviere-role published-language-enumeration */
export const EXECUTION_STEP_STATUSES = [
  'completed',
  'running',
  'anomaly',
  'suspended',
  'failed',
  'pending',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionStepStatus = (typeof EXECUTION_STEP_STATUSES)[number]

/** @riviere-role published-language-data-structure */
export interface StepTiming {
  readonly step: ExecutionStepName
  readonly label: string
  readonly durationSeconds: number
  readonly isAnomaly: boolean
  readonly status: ExecutionStepStatus
}
