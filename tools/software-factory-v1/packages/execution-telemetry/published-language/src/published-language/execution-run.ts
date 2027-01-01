import { z } from 'zod'
import { EXECUTION_STEP_NAMES, EXECUTION_STEP_STATUSES, type StepTiming } from './execution-step'
import { GITHUB_CHECKS_STATUSES, type GithubChecks } from './github-checks'
import { REVIEWER_NAMES, REVIEWER_VERDICT_STATUSES, type ReviewerVerdict } from './reviewer-verdict'
import { THINKING_LEVELS, type RunSettings } from './run-settings'
import { RUN_REPLY_KINDS, RUN_WAIT_KINDS, type RunWait } from './run-wait'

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
  /** A closed issue needs no more work, whatever state its run stopped in. */
  readonly issueClosed?: boolean | undefined
  readonly totalDurationSeconds: number
  readonly hasAnomaly: boolean
  readonly anomalySummary?: string | undefined
  /** Only a suspended run has it. A run of an older factory can be suspended without it. */
  readonly waitsFor?: RunWait | undefined
  /** Only a failed run has it. */
  readonly failureReason?: string | undefined
  readonly settings?: RunSettings | undefined
  readonly steps: readonly StepTiming[]
  readonly verdicts: readonly ReviewerVerdict[]
  /** Missing until the run has a pull request that GitHub checks. */
  readonly githubChecks?: GithubChecks | undefined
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
  issueClosed: z.boolean().optional(),
  totalDurationSeconds: z.number().nonnegative(),
  hasAnomaly: z.boolean(),
  anomalySummary: z.string().optional(),
  waitsFor: z
    .object({
      kind: z.enum(RUN_WAIT_KINDS),
      text: z.string().min(1),
      replies: z.array(z.enum(RUN_REPLY_KINDS)).min(1),
      number: z.number().int().positive(),
      runId: z.string().min(1),
      version: z.string().min(1).optional(),
    })
    .optional(),
  failureReason: z.string().optional(),
  settings: z
    .object({
      model: z.string().min(1),
      observerModel: z.string().min(1),
      thinking: z.enum(THINKING_LEVELS),
    })
    .optional(),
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
  githubChecks: z
    .object({
      status: z.enum(GITHUB_CHECKS_STATUSES),
      failed: z.array(z.object({ name: z.string().min(1), url: z.string() })),
    })
    .optional(),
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
