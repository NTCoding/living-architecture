import { z } from 'zod'
import {
  CONVERSATION_KINDS,
  CONVERSATION_SPEAKERS,
  type AgentConversation,
} from './agent-conversation'
import { EXECUTION_STEP_NAMES, EXECUTION_STEP_STATUSES, type StepTiming } from './execution-step'
import { GITHUB_CHECKS_STATUSES, type GithubChecks } from './github-checks'
import { FINDING_STATUSES, type ReviewFinding } from './review-finding'
import { REVIEWER_NAMES, REVIEWER_VERDICT_STATUSES, type ReviewerVerdict } from './reviewer-verdict'
import { THINKING_LEVELS, type RunSettings } from './run-settings'
import {
  PLAN_APPROVALS,
  RUN_REPLY_KINDS,
  RUN_WAIT_KINDS,
  type PlanApproval,
  type RunWait,
} from './run-wait'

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

/**
 * What a run does at the moment, such as the command that its agent runs.
 * @riviere-role published-language-data-structure
 */
export interface RunActivity {
  readonly doing: string
  /** The command, the file or the words that it is about. */
  readonly subject?: string | undefined
}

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
  /** Only a suspended run has it. A run of an older factory can be suspended without it. */
  readonly waitsFor?: RunWait | undefined
  /** Everything that the agents raised, with the unresolved conversations first. */
  readonly conversations: readonly AgentConversation[]
  /** Everything that the reviewers found, with the oldest review first. */
  readonly reviewFindings: readonly ReviewFinding[]
  /** Only a run that works has it. */
  readonly activity?: RunActivity | undefined
  /** The folder that the agents work in. */
  readonly worktree?: string | undefined
  /** Only a failed run has it. */
  readonly failureReason?: string | undefined
  readonly settings?: RunSettings | undefined
  /** Missing when the agents write code without an approved plan. */
  readonly planApproval?: PlanApproval | undefined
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
  waitsFor: z
    .object({
      kind: z.enum(RUN_WAIT_KINDS),
      replies: z.array(z.enum(RUN_REPLY_KINDS)).min(1),
      number: z.number().int().positive(),
      runId: z.string().min(1),
      version: z.string().min(1).optional(),
    })
    .optional(),
  conversations: z.array(
    z.object({
      kind: z.enum(CONVERSATION_KINDS),
      title: z.string().min(1),
      raisedBy: z.string().min(1),
      context: z.string().min(1),
      request: z.string().min(1),
      needs: z.string().min(1),
      messages: z.array(
        z.object({
          from: z.enum(CONVERSATION_SPEAKERS),
          text: z.string().min(1),
          at: z.string().min(1),
        }),
      ),
      resolved: z.boolean(),
      number: z.number().int().positive().optional(),
    }),
  ),
  reviewFindings: z.array(
    z.object({
      foundIn: z.string().min(1),
      reviewer: z.string().min(1),
      place: z.string().min(1).optional(),
      problem: z.string().min(1),
      status: z.enum(FINDING_STATUSES),
      fix: z.string().min(1).optional(),
      url: z.string().min(1),
    }),
  ),
  activity: z.object({ doing: z.string().min(1), subject: z.string().optional() }).optional(),
  worktree: z.string().min(1).optional(),
  failureReason: z.string().optional(),
  planApproval: z.enum(PLAN_APPROVALS).optional(),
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
      status: z.enum(EXECUTION_STEP_STATUSES),
      findings: z.number().int().nonnegative().optional(),
      fixed: z.number().int().nonnegative().optional(),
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
