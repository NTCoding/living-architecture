import { z } from 'zod'
import {
  ElapsedTime,
  ExecutionRun,
  RecordedWorkflowStep,
  type RecordedReview,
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
import { FactoryRunRecordings, type OpenedPullRequest } from './factory-run-recordings'
import type { TelemetryStorageClient } from './telemetry-storage-client'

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

/** The run that builds a ticket together with the later runs on its pull request. */
interface WorkOnTicket {
  readonly laterRuns: readonly MastraWorkflowRunRecord[]
  readonly pullRequest: OpenedPullRequest | undefined
  readonly updatedAt: string
  /** The run that the page shows, because it needs a person or because it is the newest one. */
  readonly shownRun: MastraWorkflowRunRecord
  readonly state: MastraWorkflowRunState
  readonly status: Exclude<ExecutionRunStatus, 'queued'>
  readonly number: number
  readonly hasProcess: boolean
}

/** @riviere-role data-access-storage */
export class MastraSqliteTelemetryStorageClient implements TelemetryStorageClient {
  private readonly recordings: FactoryRunRecordings

  constructor(
    private readonly client: MastraSqliteClient,
    /** Whether a living process works on the issue or the pull request with this number. */
    private readonly isWorkedOn: (number: number) => boolean,
    private readonly nowIso: () => string,
  ) {
    this.recordings = new FactoryRunRecordings(client)
  }

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    const newestRunByIssue = new Map<number, MastraWorkflowRunRecord>()
    this.recordings.listBuilds().forEach((run) => {
      const issueNumber = RunId.parse(run.runId).issueNumber()
      if (issueNumber !== undefined && !newestRunByIssue.has(issueNumber)) {
        newestRunByIssue.set(issueNumber, run)
      }
    })
    const pullRequestRuns = this.recordings.listPullRequestRuns()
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
    return {
      runId,
      messages: this.client
        .listMessagesInWindow(window)
        .map((message) => toTranscriptMessage(message, window.threadPrefixes)),
    }
  }

  /** What the agents did for the ticket, from the start of its run to the last run on its pull request. */
  private windowOf(runId: string): MastraSpanWindow | null {
    const run = this.recordings.listBuilds().find((candidate) => candidate.runId === runId)
    const issueNumber = RunId.parse(runId).issueNumber()
    if (run === undefined || issueNumber === undefined) {
      return null
    }
    const work = this.workOn(run, issueNumber, this.recordings.listPullRequestRuns())
    const activeTimes = [run, ...work.laterRuns].map((candidate) =>
      Date.parse(this.lastActiveAt(candidate, work)),
    )
    return {
      from: run.startedAt,
      to: new Date(Math.max(...activeTimes)).toISOString(),
      threadPrefixes: [
        `issue-${String(issueNumber)}-`,
        ...(work.pullRequest === undefined
          ? []
          : [`pull-request-${String(work.pullRequest.number)}-`]),
      ],
    }
  }

  private workOn(
    run: MastraWorkflowRunRecord,
    issueNumber: number,
    pullRequestRuns: readonly MastraWorkflowRunRecord[],
  ): WorkOnTicket {
    const builtWith = this.recordings.stateOf(run)
    const pullRequest = this.recordings.pullRequestOf(run)
    const laterRuns = pullRequestRuns
      .filter(
        (candidate) =>
          pullRequest !== undefined &&
          candidate.startedAt > run.startedAt &&
          RunId.parse(candidate.runId).pullRequestNumber() === pullRequest.number,
      )
      .toSorted((first, second) => first.startedAt.localeCompare(second.startedAt))
    const newest = laterRuns.at(-1) ?? run
    const newestState = newest === run ? builtWith : this.recordings.stateOf(newest)
    const state = needsPersonFirst(builtWith, newestState) ? builtWith : newestState
    const shownRun = state === builtWith ? run : newest
    const number = RunId.parse(shownRun.runId).pullRequestNumber() ?? issueNumber
    const status = STATUS_BY_MASTRA_STATUS[state.status]
    return {
      laterRuns,
      pullRequest,
      updatedAt: newest.updatedAt,
      shownRun,
      state,
      status,
      number,
      hasProcess: status === 'running' && this.isWorkedOn(number),
    }
  }

  private summaryOf(
    run: MastraWorkflowRunRecord,
    issueNumber: number,
    pullRequestRuns: readonly MastraWorkflowRunRecord[],
  ): ExecutionRunSummary {
    const work = this.workOn(run, issueNumber, pullRequestRuns)
    const { state, number, shownRun } = work
    return ExecutionRun.fromRecording({
      runId: run.runId,
      issueNumber,
      status: work.status,
      updatedAt: work.updatedAt,
      newestRun: { runId: shownRun.runId, number, hasProcess: work.hasProcess },
      recordedSteps: [
        ...this.stepsOf(run, work),
        ...work.laterRuns.flatMap((later) => this.timesOf(later, work)),
      ],
      reviews: this.newestReviewsOf([run, ...work.laterRuns]),
      githubChecks: [run, ...work.laterRuns]
        .map((each) => this.recordings.githubChecksOf(each))
        .findLast((checks) => checks !== undefined),
      waitsFor: waitOf(state, shownRun.runId, number),
      failureReason: state.errorMessage ?? undefined,
      settings: settingsSchema.safeParse(state.input).data,
      pullRequest: work.pullRequest,
    }).toSummary()
  }

  private stepsOf(
    run: MastraWorkflowRunRecord,
    work: WorkOnTicket,
  ): readonly RecordedWorkflowStep[] {
    const runLastActiveAt = this.lastActiveAt(run, work)
    return this.client.listSpansOfRun('workflow_step', run.runId).map((span) =>
      RecordedWorkflowStep.fromRecording({
        workflowStepName: parseMastraSpanLabel(span.name),
        startedAt: span.startedAt,
        endedAt: span.endedAt,
        runLastActiveAt,
      }),
    )
  }

  /** The times in which a run on the pull request worked, without the times it waited for a person. */
  private timesOf(
    later: MastraWorkflowRunRecord,
    work: WorkOnTicket,
  ): readonly RecordedWorkflowStep[] {
    const runLastActiveAt = this.lastActiveAt(later, work)
    const times = this.client.listSpansOfRun('workflow_run', later.runId)
    return (times.length === 0 ? [later] : times).map(({ startedAt, endedAt }) =>
      RecordedWorkflowStep.fromRecording({
        workflowStepName: later.workflowName,
        startedAt,
        endedAt,
        runLastActiveAt,
      }),
    )
  }

  /** Mastra only records an activity when a step starts or ends, but a living process works until now. */
  private lastActiveAt(run: MastraWorkflowRunRecord, work: WorkOnTicket): string {
    if (work.hasProcess && run.runId === work.shownRun.runId) {
      return this.nowIso()
    }
    return run.endedAt !== null && run.endedAt > run.updatedAt ? run.endedAt : run.updatedAt
  }

  private newestReviewsOf(runs: readonly MastraWorkflowRunRecord[]): readonly RecordedReview[] {
    const newest = runs
      .map((run) => this.recordings.reviewsOf(run))
      .findLast((reviews) => reviews.length > 0)
    return newest ?? []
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

function toSpanAndTokenEntry(
  agent: string,
  agentSpans: readonly MastraSpanRecord[],
  openSpanEndAt: string,
  tokensUsed: number,
): SpanAndTokenEntry {
  return {
    spanId: `agent:${agent}`,
    name: agent,
    durationSeconds: agentSpans.reduce((total, span, position) => {
      const wasCutOff = position < agentSpans.length - 1
      const endedAt = span.endedAt ?? (wasCutOff ? span.startedAt : openSpanEndAt)
      return total + ElapsedTime.fromTimestamps(span.startedAt, endedAt).inSeconds()
    }, 0),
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

function toTranscriptMessage(
  record: MastraMessageRecord,
  threadPrefixes: readonly string[],
): TranscriptMessage {
  return {
    agentId: threadPrefixes.reduce((agent, prefix) => agent.replace(prefix, ''), record.threadId),
    role: record.role,
    content: parseMastraMessageText(record),
    createdAt: record.createdAt,
  }
}
