import { z } from 'zod'
import {
  ElapsedTime,
  ExecutionRun,
  RecordedReview,
  RecordedWorkflowStep,
} from '@software-factory/execution-telemetry-domain-model'
import {
  RUN_REPLY_KINDS,
  RUN_WAIT_KINDS,
  RunId,
  THINKING_LEVELS,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type RunSpansAndTokens,
  type RunToolCalls,
  type RunTranscripts,
  type RunWait,
  type SpanAndTokenEntry,
  type ToolCallEntry,
  type TranscriptMessage,
} from '@software-factory/execution-telemetry-published-language'
import {
  parseMastraMessageText,
  type MastraMessageRecord,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-message'
import {
  parseMastraSpanLabel,
  type MastraSpanRecord,
  type MastraSpanWindow,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-span'
import type { MastraSqliteClient } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import type {
  MastraRunStatus,
  MastraWorkflowRunRecord,
  MastraWorkflowRunState,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-workflow-run'
import type { TelemetryStorageClient } from './telemetry-storage-client'

const IMPLEMENTATION_WORKFLOW_NAME = 'start-implementation'
const PULL_REQUEST_WORKFLOW_NAMES = [
  'review-pull-request',
  'address-pull-request-feedback',
] as const

const STATUS_BY_MASTRA_STATUS: Readonly<
  Record<MastraRunStatus, Exclude<ExecutionRunStatus, 'queued'>>
> = {
  running: 'running',
  waiting: 'running',
  pending: 'running',
  paused: 'running',
  suspended: 'suspended',
  success: 'completed',
  bailed: 'completed',
  failed: 'failed',
  tripwire: 'failed',
  canceled: 'failed',
  skipped: 'failed',
}

const pullRequestSchema = z.object({
  pullRequestNumber: z.number().int().positive(),
  pullRequestUrl: z.string().min(1),
})

const settingsSchema = z.object({
  model: z.string().min(1),
  observerModel: z.string().min(1),
  thinking: z.enum(THINKING_LEVELS),
})

const waitSchema = z.object({
  kind: z.enum(RUN_WAIT_KINDS),
  text: z.string().min(1),
  replies: z.array(z.enum(RUN_REPLY_KINDS)).min(1),
  version: z.string().min(1).optional(),
})

/** @riviere-role data-access-storage */
export class MastraSqliteTelemetryStorageClient implements TelemetryStorageClient {
  constructor(
    private readonly client: MastraSqliteClient,
    /** Whether a living process works on the issue or the pull request with this number. */
    private readonly isWorkedOn: (number: number) => boolean,
  ) {}

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    const newestRunByIssue = new Map<number, MastraWorkflowRunRecord>()
    this.client.listWorkflowRuns(IMPLEMENTATION_WORKFLOW_NAME).forEach((run) => {
      const issueNumber = RunId.parse(run.runId).issueNumber()
      if (issueNumber !== undefined && !newestRunByIssue.has(issueNumber)) {
        newestRunByIssue.set(issueNumber, run)
      }
    })
    const pullRequestRuns = PULL_REQUEST_WORKFLOW_NAMES.flatMap((workflowName) =>
      this.client.listWorkflowRuns(workflowName),
    )
    return Array.from(newestRunByIssue, ([issueNumber, run]) =>
      this.summaryOf(run, issueNumber, pullRequestRuns),
    )
  }

  async getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null> {
    const window = this.windowOf(runId)
    if (window === null) {
      return null
    }
    const agentSpans = this.client.listSpansInWindow('agent_run', window)
    const tokensByAgent = new Map(
      this.client
        .listAgentTokensInWindow(window)
        .map((record) => [parseMastraSpanLabel(record.agentRunName), record.tokensUsed]),
    )
    const agents = new Set(agentSpans.map((span) => parseMastraSpanLabel(span.name)))
    const spans = Array.from(agents, (agent) =>
      toSpanAndTokenEntry(
        agent,
        agentSpans.filter((span) => parseMastraSpanLabel(span.name) === agent),
        window.to,
        tokensByAgent.get(agent) ?? 0,
      ),
    )
    return {
      runId,
      totalTokens: spans.reduce((total, span) => total + span.tokensUsed, 0),
      spans,
    }
  }

  async getRunToolCalls(runId: string): Promise<RunToolCalls | null> {
    const window = this.windowOf(runId)
    if (window === null) {
      return null
    }
    const calls = this.client.listSpansInWindow('tool_call', window).map(toToolCallEntry)
    return { runId, totalCalls: calls.length, calls }
  }

  async getRunTranscripts(runId: string): Promise<RunTranscripts | null> {
    const window = this.windowOf(runId)
    if (window === null) {
      return null
    }
    const threadIds = this.client.listThreadIdsInWindow(window)
    return {
      runId,
      messages: this.client.listMessagesForThreads(threadIds).map(toTranscriptMessage),
    }
  }

  private windowOf(runId: string): MastraSpanWindow | null {
    const run = this.client
      .listWorkflowRuns(IMPLEMENTATION_WORKFLOW_NAME)
      .find((candidate) => candidate.runId === runId)
    if (run === undefined) {
      return null
    }
    return { from: run.startedAt, to: lastActiveAt(run) }
  }

  private summaryOf(
    run: MastraWorkflowRunRecord,
    issueNumber: number,
    pullRequestRuns: readonly MastraWorkflowRunRecord[],
  ): ExecutionRunSummary {
    const builtWith = this.client.readWorkflowRunState(run)
    const pullRequest = pullRequestSchema.safeParse(builtWith.openedPullRequest).data
    const laterRuns = pullRequestRuns
      .filter(
        (candidate) =>
          pullRequest !== undefined &&
          candidate.startedAt > run.startedAt &&
          RunId.parse(candidate.runId).pullRequestNumber() === pullRequest.pullRequestNumber,
      )
      .toSorted((first, second) => first.startedAt.localeCompare(second.startedAt))
    const newest = laterRuns.at(-1) ?? run
    const newestState = newest === run ? builtWith : this.client.readWorkflowRunState(newest)
    const state = needsPersonFirst(builtWith, newestState) ? builtWith : newestState
    const shownRunId = state === builtWith ? run.runId : newest.runId
    const number = RunId.parse(shownRunId).pullRequestNumber() ?? issueNumber
    const status = STATUS_BY_MASTRA_STATUS[state.status]
    return ExecutionRun.fromRecording({
      runId: run.runId,
      issueNumber,
      status,
      updatedAt: newest.updatedAt,
      newestRun: {
        runId: shownRunId,
        number,
        hasProcess: status === 'running' && this.isWorkedOn(number),
      },
      recordedSteps: [
        ...this.stepsOf(run),
        ...laterRuns.map((later) =>
          RecordedWorkflowStep.fromRecording({
            workflowStepName: later.workflowName,
            startedAt: later.startedAt,
            endedAt: later.endedAt,
            runLastActiveAt: lastActiveAt(later),
          }),
        ),
      ],
      reviews: this.newestReviewsOf([run, ...laterRuns]),
      waitsFor: waitOf(state, shownRunId, number),
      failureReason: state.errorMessage ?? undefined,
      settings: settingsSchema.safeParse(state.input).data,
      pullRequest:
        pullRequest === undefined
          ? undefined
          : { number: pullRequest.pullRequestNumber, url: pullRequest.pullRequestUrl },
    }).toSummary()
  }

  private stepsOf(run: MastraWorkflowRunRecord): readonly RecordedWorkflowStep[] {
    return this.client.listWorkflowSteps(run.runId).map((span) =>
      RecordedWorkflowStep.fromRecording({
        workflowStepName: parseMastraSpanLabel(span.name),
        startedAt: span.startedAt,
        endedAt: span.endedAt,
        runLastActiveAt: lastActiveAt(run),
      }),
    )
  }

  private newestReviewsOf(runs: readonly MastraWorkflowRunRecord[]): readonly RecordedReview[] {
    const newest = runs
      .map((run) => this.client.listReviewSteps(run.runId))
      .findLast((reviewSteps) => reviewSteps.length > 0)
    return (newest ?? []).map(({ stepName, result }) =>
      RecordedReview.fromRecording({ workflowStepName: stepName, result: result ?? undefined }),
    )
  }
}

/** The run that built the ticket can still wait for a person after a later run on its pull request. */
function needsPersonFirst(
  builtWith: MastraWorkflowRunState,
  newestState: MastraWorkflowRunState,
): boolean {
  return builtWith.status === 'suspended' && newestState.status !== 'suspended'
}

/** A run of an older factory waits in a way that no command can continue, so it has no wait. */
function waitOf(state: MastraWorkflowRunState, runId: string, number: number): RunWait | undefined {
  const wait = waitSchema.safeParse(state.suspendPayload).data
  return wait === undefined ? undefined : { ...wait, number, runId }
}

function lastActiveAt(run: MastraWorkflowRunRecord): string {
  if (run.endedAt === null) {
    return run.updatedAt
  }
  return run.endedAt > run.updatedAt ? run.endedAt : run.updatedAt
}

function toSpanAndTokenEntry(
  agent: string,
  agentSpans: readonly MastraSpanRecord[],
  openSpanEndAt: string,
  tokensUsed: number,
): SpanAndTokenEntry {
  return {
    spanId: `agent:${agent}`,
    name: agent,
    durationSeconds: agentSpans.reduce(
      (total, span) =>
        total +
        ElapsedTime.fromTimestamps(span.startedAt, span.endedAt ?? openSpanEndAt).inSeconds(),
      0,
    ),
    tokensUsed,
    detail: agentSpans.length === 1 ? '1 agent run' : `${String(agentSpans.length)} agent runs`,
  }
}

function toToolCallEntry(span: MastraSpanRecord, index: number): ToolCallEntry {
  return {
    index: index + 1,
    toolName: parseMastraSpanLabel(span.name),
    durationMs: ElapsedTime.fromTimestamps(
      span.startedAt,
      span.endedAt ?? span.startedAt,
    ).inMilliseconds(),
  }
}

function toTranscriptMessage(record: MastraMessageRecord): TranscriptMessage {
  return {
    agentId: record.threadId,
    role: record.role,
    content: parseMastraMessageText(record),
    createdAt: record.createdAt,
  }
}
