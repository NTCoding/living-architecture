/** @riviere-role published-language-enumeration */
export const EXECUTION_STEP_NAMES = [
  'setup',
  'plan',
  'implement',
  'ai-review',
  'fix',
  'github-checks',
  'human-review',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionStepName = (typeof EXECUTION_STEP_NAMES)[number]

/** @riviere-role published-language-enumeration */
export const EXECUTION_STEP_STATUSES = [
  'completed',
  'running',
  'suspended',
  'failed',
  'pending',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionStepStatus = (typeof EXECUTION_STEP_STATUSES)[number]

/**
 * One stop on the timeline of a ticket. Each round has an AI review or only looks at the checks on
 * GitHub, and it has a fix when there was something to fix.
 * @riviere-role published-language-data-structure
 */
export interface StepTiming {
  readonly step: ExecutionStepName
  readonly label: string
  readonly durationSeconds: number
  readonly status: ExecutionStepStatus
  /** How many problems a finished round found. */
  readonly findings?: number | undefined
  /** How many of those problems a finished fix solved. */
  readonly fixed?: number | undefined
}
