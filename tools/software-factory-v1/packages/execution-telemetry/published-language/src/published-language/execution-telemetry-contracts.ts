import { z } from 'zod'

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

/** @riviere-role published-language-enumeration */
export const REVIEWER_NAMES = ['arch', 'code-review', 'bugs', 'coderabbit'] as const

/** @riviere-role published-language-enumeration-type */
export type ReviewerName = (typeof REVIEWER_NAMES)[number]

/** @riviere-role published-language-enumeration */
export const REVIEWER_VERDICT_STATUSES = ['passed', 'findings', 'waiting', 'pending'] as const

/** @riviere-role published-language-enumeration-type */
export type ReviewerVerdictStatus = (typeof REVIEWER_VERDICT_STATUSES)[number]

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
  'pending',
] as const

/** @riviere-role published-language-enumeration-type */
export type ExecutionStepStatus = (typeof EXECUTION_STEP_STATUSES)[number]

const stepTimingSchema = z.object({
  step: z.enum(EXECUTION_STEP_NAMES),
  label: z.string().min(1),
  durationSeconds: z.number().nonnegative(),
  isAnomaly: z.boolean(),
  status: z.enum(EXECUTION_STEP_STATUSES),
})

const reviewerVerdictSchema = z.object({
  reviewer: z.enum(REVIEWER_NAMES),
  status: z.enum(REVIEWER_VERDICT_STATUSES),
  detail: z.string().optional(),
})

const executionRunSummarySchema = z.object({
  runId: z.string().min(1),
  issueNumber: z.number().int().positive(),
  epicSlug: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(EXECUTION_RUN_STATUSES),
  boardColumn: z.enum(EXECUTION_BOARD_COLUMNS),
  prNumber: z.number().int().positive().optional(),
  prUrl: z.string().optional(),
  issueUrl: z.string().optional(),
  totalDurationSeconds: z.number().nonnegative(),
  hasAnomaly: z.boolean(),
  anomalySummary: z.string().optional(),
  suspendedReason: z.string().optional(),
  steps: z.array(stepTimingSchema),
  verdicts: z.array(reviewerVerdictSchema),
  updatedAt: z.string().min(1),
})

const spanAndTokenEntrySchema = z.object({
  spanId: z.string().min(1),
  name: z.string().min(1),
  durationSeconds: z.number().nonnegative(),
  tokensUsed: z.number().int().nonnegative(),
  detail: z.string(),
})

const runSpansAndTokensSchema = z.object({
  runId: z.string().min(1),
  totalTokens: z.number().int().nonnegative(),
  spans: z.array(spanAndTokenEntrySchema),
})

const toolCallEntrySchema = z.object({
  index: z.number().int().positive(),
  toolName: z.string().min(1),
  target: z.string().min(1),
  durationMs: z.number().nonnegative(),
  outcome: z.string().min(1),
})

const runToolCallsSchema = z.object({
  runId: z.string().min(1),
  totalCalls: z.number().int().nonnegative(),
  calls: z.array(toolCallEntrySchema),
})

const transcriptMessageSchema = z.object({
  agentId: z.string().min(1),
  role: z.enum(['system', 'user', 'assistant', 'tool']),
  content: z.string(),
  createdAt: z.string().min(1),
})

const runTranscriptsSchema = z.object({
  runId: z.string().min(1),
  messages: z.array(transcriptMessageSchema),
})

/** @riviere-role published-language-data-structure */
export interface StepTiming {
  readonly step: ExecutionStepName
  readonly label: string
  readonly durationSeconds: number
  readonly isAnomaly: boolean
  readonly status: ExecutionStepStatus
}

/** @riviere-role published-language-data-structure */
export interface ReviewerVerdict {
  readonly reviewer: ReviewerName
  readonly status: ReviewerVerdictStatus
  readonly detail?: string | undefined
}

/** @riviere-role published-language-schema */
export interface ExecutionRunSummary {
  readonly runId: string
  readonly issueNumber: number
  readonly epicSlug: string
  readonly title: string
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

/** @riviere-role published-language-data-structure */
export interface SpanAndTokenEntry {
  readonly spanId: string
  readonly name: string
  readonly durationSeconds: number
  readonly tokensUsed: number
  readonly detail: string
}

/** @riviere-role published-language-schema */
export interface RunSpansAndTokens {
  readonly runId: string
  readonly totalTokens: number
  readonly spans: readonly SpanAndTokenEntry[]
}

/** @riviere-role published-language-data-structure */
export interface ToolCallEntry {
  readonly index: number
  readonly toolName: string
  readonly target: string
  readonly durationMs: number
  readonly outcome: string
}

/** @riviere-role published-language-schema */
export interface RunToolCalls {
  readonly runId: string
  readonly totalCalls: number
  readonly calls: readonly ToolCallEntry[]
}

/** @riviere-role published-language-data-structure */
export interface TranscriptMessage {
  readonly agentId: string
  readonly role: 'system' | 'user' | 'assistant' | 'tool'
  readonly content: string
  readonly createdAt: string
}

/** @riviere-role published-language-schema */
export interface RunTranscripts {
  readonly runId: string
  readonly messages: readonly TranscriptMessage[]
}

function parseWithSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
):
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}

/** @riviere-role published-language-parser */
export function parseExecutionRunSummary(
  value: unknown,
):
  | { readonly success: true; readonly data: ExecutionRunSummary }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(executionRunSummarySchema, value)
}

/** @riviere-role published-language-parser */
export function parseRunSpansAndTokens(
  value: unknown,
):
  | { readonly success: true; readonly data: RunSpansAndTokens }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(runSpansAndTokensSchema, value)
}

/** @riviere-role published-language-parser */
export function parseRunToolCalls(
  value: unknown,
):
  | { readonly success: true; readonly data: RunToolCalls }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(runToolCallsSchema, value)
}

/** @riviere-role published-language-parser */
export function parseRunTranscripts(
  value: unknown,
):
  | { readonly success: true; readonly data: RunTranscripts }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(runTranscriptsSchema, value)
}
