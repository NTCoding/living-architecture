import { z } from 'zod'
import { EXECUTION_STEP_NAMES, EXECUTION_STEP_STATUSES, type StepTiming } from './execution-step'
import { REVIEWER_NAMES, REVIEWER_VERDICT_STATUSES, type ReviewerVerdict } from './reviewer-verdict'

/** @riviere-role domain-error */
export class InvalidRunIdError extends Error {
  constructor(raw: string) {
    super(`Invalid execution run id '${raw}'. Expected a non-empty identifier.`)
    this.name = 'InvalidRunIdError'
  }
}

/** @riviere-role value-object */
export class RunId {
  declare private readonly brand: 'RunId'

  private constructor(readonly value: string) {}

  static parse(raw: string): RunId {
    const trimmed = raw.trim()
    if (trimmed.length === 0) {
      throw new InvalidRunIdError(raw)
    }
    return new RunId(trimmed)
  }

  toString(): string {
    return this.value
  }
}

/** @riviere-role published-language-enumeration */
export const EXECUTION_RUN_STATUSES = [
  'queued',
  'running',
  'suspended',
  'completed',
  'failed',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionRunStatus = (typeof EXECUTION_RUN_STATUSES)[number]

/** @riviere-role published-language-enumeration */
export const EXECUTION_BOARD_COLUMNS = [
  'queued',
  'implementing',
  'ai-review',
  'human-review',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionBoardColumn = (typeof EXECUTION_BOARD_COLUMNS)[number]

/** @riviere-role published-language-schema */
export interface ExecutionRunSummary {
  readonly runId: string
  readonly issueNumber: number
  readonly epicSlug?: string | undefined
  readonly title?: string | undefined
  readonly status: ExecutionRunStatus
  readonly boardColumn: ExecutionBoardColumn
  readonly prNumber?: number | undefined
  readonly prUrl?: string | undefined
  readonly issueUrl?: string | undefined
  readonly totalDurationSeconds: number
  readonly hasAnomaly: boolean
  readonly anomalySummary?: string | undefined
  readonly suspendedReason?: string | undefined
  readonly steps: readonly StepTiming[]
  readonly verdicts: readonly ReviewerVerdict[]
  readonly updatedAt: string
}

const executionRunSummarySchema = z.object({
  runId: z.string().min(1),
  issueNumber: z.number().int().positive(),
  epicSlug: z.string().optional(),
  title: z.string().optional(),
  status: z.enum(EXECUTION_RUN_STATUSES),
  boardColumn: z.enum(EXECUTION_BOARD_COLUMNS),
  prNumber: z.number().int().positive().optional(),
  prUrl: z.string().optional(),
  issueUrl: z.string().optional(),
  totalDurationSeconds: z.number().nonnegative(),
  hasAnomaly: z.boolean(),
  anomalySummary: z.string().optional(),
  suspendedReason: z.string().optional(),
  steps: z.array(
    z.object({
      step: z.enum(EXECUTION_STEP_NAMES),
      label: z.string().min(1),
      durationSeconds: z.number().nonnegative(),
      isAnomaly: z.boolean(),
      status: z.enum(EXECUTION_STEP_STATUSES),
    }),
  ),
  verdicts: z.array(
    z.object({
      reviewer: z.enum(REVIEWER_NAMES),
      status: z.enum(REVIEWER_VERDICT_STATUSES),
      detail: z.string().optional(),
    }),
  ),
  updatedAt: z.string().min(1),
})

/** @riviere-role published-language-parser */
export function parseExecutionRunSummary(
  value: unknown,
):
  | { readonly success: true; readonly data: ExecutionRunSummary }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = executionRunSummarySchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
