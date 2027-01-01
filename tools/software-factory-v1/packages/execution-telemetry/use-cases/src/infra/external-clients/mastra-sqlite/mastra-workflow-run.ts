import { z } from 'zod'
import { parseMastraJson, parseMastraRows } from './mastra-rows'

const MASTRA_RUN_STATUSES = [
  'running',
  'success',
  'failed',
  'tripwire',
  'suspended',
  'waiting',
  'pending',
  'canceled',
  'bailed',
  'paused',
  'skipped',
] as const

/** @riviere-role external-client-model */
export type MastraRunStatus = (typeof MASTRA_RUN_STATUSES)[number]

/** @riviere-role external-client-model */
export interface MastraWorkflowRunRecord {
  readonly runId: string
  readonly workflowName: string
  readonly startedAt: string
  readonly endedAt: string | null
  readonly updatedAt: string
}

/**
 * What the newest snapshot of a run contains.
 * @riviere-role external-client-model
 */
export interface MastraWorkflowRunState {
  readonly status: MastraRunStatus
  readonly errorMessage: string | null
  readonly input: unknown
  /** What the suspended step handed over, or null when no step is suspended. */
  readonly suspendPayload: unknown
  /** The step that works on a reply at the moment, or null when none does. */
  readonly resumed: MastraResumedStep | null
}

/** @riviere-role external-client-model */
export interface MastraResumedStep {
  /** What the step handed over before it was suspended. */
  readonly suspendPayload: unknown
  readonly resumePayload: unknown
  /** In milliseconds since 1970. */
  readonly resumedAt: number
}

/** @riviere-role external-client-model */
export interface MastraStepOutputRecord {
  readonly stepName: string
  /** Null while the step works. */
  readonly output: unknown
}

const workflowRunRowSchema = z.object({
  runId: z.string().min(1),
  workflowName: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().min(1).nullable(),
  updatedAt: z.string().min(1),
})

const jsonColumnSchema = z.string().nullable().transform(parseMastraJson)

const resumedStepSchema = z
  .object({ suspendPayload: z.unknown(), resumePayload: z.unknown(), resumedAt: z.number() })
  .transform(({ suspendPayload, resumePayload, resumedAt }) => ({
    suspendPayload,
    resumePayload,
    resumedAt,
  }))

const outputFieldRowSchema = z.object({ field: jsonColumnSchema })

const workflowRunStateRowSchema = z.object({
  status: z.enum(MASTRA_RUN_STATUSES),
  errorMessage: z.string().min(1).nullable(),
  input: jsonColumnSchema,
  suspendPayload: jsonColumnSchema,
  resumed: jsonColumnSchema.pipe(resumedStepSchema.nullable()),
})

const stepOutputRowSchema = z.object({
  stepName: z.string().min(1),
  output: jsonColumnSchema,
})

/** @riviere-role external-client-service */
export function parseMastraWorkflowRuns(
  rows: readonly unknown[],
): readonly MastraWorkflowRunRecord[] {
  return parseMastraRows(workflowRunRowSchema, 'mastra_workflow_snapshot', rows)
}

/** @riviere-role external-client-service */
export function parseMastraWorkflowRunStates(
  rows: readonly unknown[],
): readonly MastraWorkflowRunState[] {
  return parseMastraRows(workflowRunStateRowSchema, 'the snapshot of a workflow run', rows)
}

/** @riviere-role external-client-service */
export function parseMastraStepOutputs(
  rows: readonly unknown[],
): readonly MastraStepOutputRecord[] {
  return parseMastraRows(stepOutputRowSchema, 'the steps of a workflow run', rows)
}

/** @riviere-role external-client-service */
export function parseMastraOutputFields(rows: readonly unknown[]): readonly unknown[] {
  return parseMastraRows(outputFieldRowSchema, 'a field of the steps of a workflow run', rows).map(
    (row) => row.field,
  )
}
