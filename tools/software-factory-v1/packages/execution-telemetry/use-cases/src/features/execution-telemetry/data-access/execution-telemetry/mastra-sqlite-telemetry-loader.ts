import {
  EXECUTION_STEP_NAMES,
  REVIEWER_NAMES,
  type ExecutionBoardColumn,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type ExecutionStepName,
  type ExecutionStepStatus,
  type ReviewerName,
  type ReviewerVerdict,
  type SpanAndTokenEntry,
  type StepTiming,
  type ToolCallEntry,
  type TranscriptMessage,
} from '@software-factory/execution-telemetry-published-language'
import type {
  ExecutionRunSummariesSnapshot,
  OptionalRunSpansAndTokens,
  OptionalRunToolCalls,
  OptionalRunTranscripts,
} from '../../queries/execution-telemetry-snapshot'
import type { MastraSqliteClient } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import {
  parseMastraMessageText,
  parseMastraSpanLabel,
  type MastraMessageRecord,
  type MastraSpanRecord,
  type MastraSpanWindow,
  type MastraWorkflowRunRecord,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-model'

const IMPLEMENTATION_WORKFLOW_NAME = 'start-implementation'
const RUN_ID_ISSUE_PATTERN = /^issue-(?<issueNumber>\d+)(?:-\d+)?$/
const MILLISECONDS_PER_SECOND = 1000

const STEP_LABELS: Readonly<Record<ExecutionStepName, string>> = {
  setup: 'Setup',
  plan: 'Plan',
  implement: 'Implement',
  'create-pr': 'PR',
  'ai-review': 'AI Review',
  'human-review': 'Human',
}

const WORKFLOW_STEPS_BY_EXECUTION_STEP: Readonly<Record<ExecutionStepName, readonly string[]>> = {
  setup: ['load-issue', 'prepare-branch', 'install-dependencies'],
  plan: ['draft-plan', 'publish-plan', 'wait-for-plan-clarification'],
  implement: ['implement', 'push-branch'],
  'create-pr': ['draft-pull-request', 'open-pull-request'],
  'ai-review': [
    'open-review-cycle',
    'review-cycle',
    'architecture-review',
    'code-review',
    'bug-scanner',
    'collect-verdicts',
    'publish-review-findings',
    'wait-for-coderabbit',
    'address-feedback',
    'plan-review-replies',
    'reply-to-review-comment',
    'close-review-replies',
  ],
  'human-review': ['mark-ready-for-human'],
}

const REVIEWER_BY_WORKFLOW_STEP: ReadonlyMap<string, ReviewerName> = new Map([
  ['architecture-review', 'arch'],
  ['code-review', 'code-review'],
  ['bug-scanner', 'bugs'],
  ['wait-for-coderabbit', 'coderabbit'],
])

interface AccumulatedStep {
  readonly durationSeconds: number
  readonly status: ExecutionStepStatus
}

/** @riviere-role query-model-loader */
export class MastraSqliteTelemetryLoader {
  constructor(private readonly client: MastraSqliteClient) {}

  async loadRunSummaries(): Promise<ExecutionRunSummariesSnapshot> {
    return {
      runs: latestRunPerIssue(this.client.listWorkflowRuns(IMPLEMENTATION_WORKFLOW_NAME)).map(
        (identified) => this.toSummary(identified.run, identified.issueNumber),
      ),
    }
  }

  async loadRunSpansAndTokens(runId: string): Promise<OptionalRunSpansAndTokens> {
    const window = this.windowFor(runId)
    if (window === null) {
      return { spansAndTokens: null }
    }
    const spans = this.client.listSpansInWindow('agent_run', window)
    const tokensByAgent = new Map(
      this.client
        .listAgentTokensInWindow(window)
        .map((record) => [parseMastraSpanLabel(record.agentRunName), record.tokensUsed]),
    )
    const entries = summariseAgentRuns(spans, window.to, tokensByAgent)
    return {
      spansAndTokens: {
        runId,
        totalTokens: entries.reduce((total, entry) => total + entry.tokensUsed, 0),
        spans: entries,
      },
    }
  }

  async loadRunToolCalls(runId: string): Promise<OptionalRunToolCalls> {
    const window = this.windowFor(runId)
    if (window === null) {
      return { toolCalls: null }
    }
    const calls = this.client
      .listSpansInWindow('tool_call', window)
      .map((span, index) => toToolCallEntry(span, index))
    return { toolCalls: { runId, totalCalls: calls.length, calls } }
  }

  async loadRunTranscripts(runId: string, agentId?: string): Promise<OptionalRunTranscripts> {
    const window = this.windowFor(runId)
    if (window === null) {
      return { transcripts: null }
    }
    const threadIds = this.client.listThreadIdsInWindow(window)
    const messages = this.client
      .listMessagesForThreads(threadIds)
      .map(toTranscriptMessage)
      .filter((message) => agentId === undefined || message.agentId === agentId)
    return { transcripts: { runId, messages } }
  }

  private windowFor(runId: string): MastraSpanWindow | null {
    const run = this.client
      .listWorkflowRuns(IMPLEMENTATION_WORKFLOW_NAME)
      .find((candidate) => candidate.runId === runId)
    if (run === undefined) {
      return null
    }
    return { from: run.startedAt, to: latestTimestamp(run) }
  }

  private toSummary(run: MastraWorkflowRunRecord, issueNumber: number): ExecutionRunSummary {
    const stepSpans = this.client.listWorkflowSteps(run.runId)
    const steps = buildSteps(stepSpans, latestTimestamp(run))
    return {
      runId: run.runId,
      issueNumber,
      status: resolveRunStatus(run, stepSpans),
      boardColumn: resolveBoardColumn(steps),
      totalDurationSeconds: steps.reduce((total, step) => total + step.durationSeconds, 0),
      hasAnomaly: false,
      steps,
      verdicts: buildVerdicts(stepSpans),
      updatedAt: run.updatedAt,
    }
  }
}

interface IdentifiedRun {
  readonly run: MastraWorkflowRunRecord
  readonly issueNumber: number
}

function latestRunPerIssue(runs: readonly MastraWorkflowRunRecord[]): readonly IdentifiedRun[] {
  const latestByIssue = new Map<number, IdentifiedRun>()
  runs.forEach((run) => {
    const issueNumber = issueNumberOf(run.runId)
    if (issueNumber === null || latestByIssue.has(issueNumber)) {
      return
    }
    latestByIssue.set(issueNumber, { run, issueNumber })
  })
  return [...latestByIssue.values()]
}

function issueNumberOf(runId: string): number | null {
  const digits = RUN_ID_ISSUE_PATTERN.exec(runId)?.groups?.['issueNumber']
  if (digits === undefined) {
    return null
  }
  return Number(digits)
}

function latestTimestamp(run: MastraWorkflowRunRecord): string {
  if (run.endedAt === null) {
    return run.updatedAt
  }
  return run.endedAt > run.updatedAt ? run.endedAt : run.updatedAt
}

function buildSteps(
  stepSpans: readonly MastraSpanRecord[],
  openSpanEndAt: string,
): readonly StepTiming[] {
  const accumulated = accumulateSteps(stepSpans, openSpanEndAt)
  return EXECUTION_STEP_NAMES.flatMap((step) => {
    const found = accumulated.get(step)
    if (found === undefined) {
      return []
    }
    return [
      {
        step,
        label: STEP_LABELS[step],
        durationSeconds: found.durationSeconds,
        isAnomaly: false,
        status: found.status,
      },
    ]
  })
}

function accumulateSteps(
  stepSpans: readonly MastraSpanRecord[],
  openSpanEndAt: string,
): ReadonlyMap<ExecutionStepName, AccumulatedStep> {
  const accumulated = new Map<ExecutionStepName, AccumulatedStep>()
  stepSpans.forEach((span) => {
    const step = executionStepFor(parseMastraSpanLabel(span.name))
    if (step === null) {
      return
    }
    const previous = accumulated.get(step)
    accumulated.set(step, {
      durationSeconds:
        (previous === undefined ? 0 : previous.durationSeconds) +
        spanDurationSeconds(span, openSpanEndAt),
      status: nextStepStatus(span.endedAt === null, previous),
    })
  })
  return accumulated
}

function nextStepStatus(
  isOpen: boolean,
  previous: AccumulatedStep | undefined,
): ExecutionStepStatus {
  if (isOpen) {
    return 'running'
  }
  if (previous === undefined) {
    return 'completed'
  }
  return previous.status
}

function executionStepFor(workflowStepName: string): ExecutionStepName | null {
  const matched = EXECUTION_STEP_NAMES.find((step) =>
    WORKFLOW_STEPS_BY_EXECUTION_STEP[step].includes(workflowStepName),
  )
  if (matched === undefined) {
    return null
  }
  return matched
}

function spanDurationSeconds(span: MastraSpanRecord, openSpanEndAt: string): number {
  const endedAt = span.endedAt ?? openSpanEndAt
  const startedAt = Date.parse(span.startedAt)
  const ended = Date.parse(endedAt)
  if (Number.isNaN(startedAt) || Number.isNaN(ended) || ended <= startedAt) {
    return 0
  }
  return Math.round((ended - startedAt) / MILLISECONDS_PER_SECOND)
}

function resolveRunStatus(
  run: MastraWorkflowRunRecord,
  stepSpans: readonly MastraSpanRecord[],
): ExecutionRunStatus {
  if (stepSpans.length === 0) {
    return 'queued'
  }
  const failed = stepSpans.some((span) => span.errorPreview !== null)
  if (failed) {
    return 'failed'
  }
  if (run.endedAt !== null) {
    return 'completed'
  }
  return 'running'
}

function resolveBoardColumn(steps: readonly StepTiming[]): ExecutionBoardColumn {
  if (steps.length === 0) {
    return 'queued'
  }
  const present = new Set(steps.map((step) => step.step))
  if (present.has('human-review')) {
    return 'human-review'
  }
  if (present.has('ai-review')) {
    return 'ai-review'
  }
  return 'implementing'
}

function buildVerdicts(stepSpans: readonly MastraSpanRecord[]): readonly ReviewerVerdict[] {
  const verdictsByReviewer = new Map<ReviewerName, ReviewerVerdict>()
  stepSpans.forEach((span) => {
    const reviewer = REVIEWER_BY_WORKFLOW_STEP.get(parseMastraSpanLabel(span.name))
    if (reviewer === undefined || verdictsByReviewer.has(reviewer)) {
      return
    }
    verdictsByReviewer.set(reviewer, verdictFor(reviewer, span))
  })
  return REVIEWER_NAMES.flatMap((reviewer) => {
    const verdict = verdictsByReviewer.get(reviewer)
    if (verdict === undefined) {
      return []
    }
    return [verdict]
  })
}

function verdictFor(reviewer: ReviewerName, span: MastraSpanRecord): ReviewerVerdict {
  if (span.endedAt === null) {
    return { reviewer, status: 'waiting', detail: 'review step in progress' }
  }
  return { reviewer, status: 'passed', detail: 'review step completed, findings not recorded' }
}

function summariseAgentRuns(
  spans: readonly MastraSpanRecord[],
  openSpanEndAt: string,
  tokensByAgent: ReadonlyMap<string, number>,
): readonly SpanAndTokenEntry[] {
  const durationsByAgent = new Map<string, { durationSeconds: number; runCount: number }>()
  spans.forEach((span) => {
    const agent = parseMastraSpanLabel(span.name)
    const previous = durationsByAgent.get(agent)
    durationsByAgent.set(agent, {
      durationSeconds:
        (previous === undefined ? 0 : previous.durationSeconds) +
        spanDurationSeconds(span, openSpanEndAt),
      runCount: (previous === undefined ? 0 : previous.runCount) + 1,
    })
  })
  return [...durationsByAgent.entries()].map(([agent, summary]) => ({
    spanId: `agent:${agent}`,
    name: agent,
    durationSeconds: summary.durationSeconds,
    tokensUsed: tokensByAgent.get(agent) ?? 0,
    detail: summary.runCount === 1 ? '1 agent run' : `${String(summary.runCount)} agent runs`,
  }))
}

function toToolCallEntry(span: MastraSpanRecord, index: number): ToolCallEntry {
  return {
    index: index + 1,
    toolName: parseMastraSpanLabel(span.name),
    durationMs: durationMilliseconds(span),
  }
}

function durationMilliseconds(span: MastraSpanRecord): number {
  const startedAt = Date.parse(span.startedAt)
  const endedAt = span.endedAt === null ? startedAt : Date.parse(span.endedAt)
  if (Number.isNaN(startedAt) || Number.isNaN(endedAt) || endedAt <= startedAt) {
    return 0
  }
  return endedAt - startedAt
}

function toTranscriptMessage(record: MastraMessageRecord): TranscriptMessage {
  return {
    agentId: record.threadId,
    role: record.role,
    content: parseMastraMessageText(record),
    createdAt: record.createdAt,
  }
}
