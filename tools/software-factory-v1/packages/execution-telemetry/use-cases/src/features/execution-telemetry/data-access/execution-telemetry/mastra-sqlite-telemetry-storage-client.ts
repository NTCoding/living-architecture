import { z } from 'zod'
import {
  ElapsedTime,
  ExecutionRun,
  RecordedToolCall,
  RecordedWorkflowStep,
} from '@software-factory/execution-telemetry-domain-model'
import {
  RunId,
  THINKING_LEVELS,
  type AgentConversation,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type PlanApproval,
  type RunSpansAndTokens,
  type RunToolCalls,
  type RunTranscripts,
  type SpanAndTokenEntry,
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
import {
  parseMastraToolName,
  parseMastraToolSubject,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-tool-input'
import { AgentConversationRecordings } from './agent-conversation-recordings'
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

const needsPlanApprovalSchema = z.object({ planApproval: z.literal(true) })

const approvalSchema = z.object({ kind: z.literal('approve') })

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
  private readonly conversations: AgentConversationRecordings

  constructor(
    private readonly client: MastraSqliteClient,
    /** Whether a living process works on the issue or the pull request with this number. */
    private readonly isWorkedOn: (number: number) => boolean,
    private readonly nowIso: () => string,
  ) {
    this.recordings = new FactoryRunRecordings(client)
    this.conversations = new AgentConversationRecordings(client)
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
    const calls = this.client
      .listSpansInWindow('tool_call', window)
      .map((span, position) => toolCallOf(span).toEntry(position + 1))
    return { runId, totalCalls: calls.length, calls }
  }

  /** What the agents wrote. The instructions that the factory sent them are not their words. */
  async getRunTranscripts(runId: string): Promise<RunTranscripts | null> {
    const window = this.windowOf(runId)
    if (window === null) {
      return null
    }
    return {
      runId,
      messages: this.client
        .listMessagesInWindow(window)
        .filter(({ role }) => role === 'assistant')
        .map((message) => toTranscriptMessage(message, window.threadPrefixes))
        .filter(({ content }) => content !== ''),
    }
  }

  /** What the agents did for the ticket, from the start of its run to the last run on its pull request. */
  private windowOf(runId: string): MastraSpanWindow | null {
    const run = this.recordings.listBuilds().find((candidate) => candidate.runId === runId)
    const issueNumber = RunId.parse(runId).issueNumber()
    if (run === undefined || issueNumber === undefined) {
      return null
    }
    return this.windowOfWork(
      run,
      issueNumber,
      this.workOn(run, issueNumber, this.recordings.listPullRequestRuns()),
    )
  }

  private windowOfWork(
    run: MastraWorkflowRunRecord,
    issueNumber: number,
    work: WorkOnTicket,
  ): MastraSpanWindow {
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
    const runs = [run, ...work.laterRuns]
    return ExecutionRun.fromRecording({
      runId: run.runId,
      issueNumber,
      status: work.status,
      updatedAt: work.updatedAt,
      newestRun: { runId: shownRun.runId, number, hasProcess: work.hasProcess },
      buildSteps: this.stepsOf(run, work),
      rounds: this.recordings.roundsOf(run, this.lastActiveAt(run, work)),
      laterRounds: work.laterRuns.flatMap((later) =>
        this.recordings.roundsOf(later, this.lastActiveAt(later, work)),
      ),
      newestToolCall: this.newestToolCallOf(run, issueNumber, work),
      conversations: this.conversationsOf(run, work),
      worktree: this.recordings.worktreeOf(shownRun),
      githubChecks: runs
        .map((each) => this.recordings.githubChecksOf(each))
        .findLast((checks) => checks !== undefined),
      changesRequestedBy:
        runs
          .map((each) => this.recordings.changesRequestedBy(each))
          .findLast((reviewers) => reviewers !== undefined) ?? [],
      waitsFor: this.conversations.waitOf(state, shownRun.runId, number),
      failureReason: state.errorMessage ?? undefined,
      settings: settingsSchema.safeParse(state.input).data,
      planApproval: planApprovalOf(state),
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

  /** Only a run that works has something that it does now. */
  private newestToolCallOf(
    run: MastraWorkflowRunRecord,
    issueNumber: number,
    work: WorkOnTicket,
  ): RecordedToolCall | undefined {
    const span = work.hasProcess
      ? this.client.readNewestSpanInWindow('tool_call', this.windowOfWork(run, issueNumber, work))
      : undefined
    return span === undefined ? undefined : toolCallOf(span)
  }

  private conversationsOf(
    run: MastraWorkflowRunRecord,
    work: WorkOnTicket,
  ): readonly AgentConversation[] {
    const settled = [run, ...work.laterRuns].flatMap((each) =>
      this.conversations.settledIn(each, this.recordings.reviewCyclesOf(each).at(0)),
    )
    return [...settled, ...this.conversations.openIn(work.state, settled)]
  }

  /** Mastra only records an activity when a step starts or ends, but a living process works until now. */
  private lastActiveAt(run: MastraWorkflowRunRecord, work: WorkOnTicket): string {
    if (work.hasProcess && run.runId === work.shownRun.runId) {
      return this.nowIso()
    }
    return run.endedAt !== null && run.endedAt > run.updatedAt ? run.endedAt : run.updatedAt
  }
}

/** The agents are continuing some seconds after the person approved, because it has to start first. */
function planApprovalOf({ input, resumed }: MastraWorkflowRunState): PlanApproval | undefined {
  if (!needsPlanApprovalSchema.safeParse(input).success) {
    return undefined
  }
  return approvalSchema.safeParse(resumed?.resumePayload).success ? 'given' : 'needed'
}

/** The run that built the ticket can still wait for a person after a later run on its pull request. */
function needsPersonFirst(
  builtWith: MastraWorkflowRunState,
  newestState: MastraWorkflowRunState,
): boolean {
  return builtWith.status === 'suspended' && newestState.status !== 'suspended'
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

function toolCallOf(span: MastraSpanRecord): RecordedToolCall {
  return RecordedToolCall.fromRecording({
    toolName: parseMastraToolName(parseMastraSpanLabel(span.name)),
    startedAt: span.startedAt,
    endedAt: span.endedAt,
    subject: parseMastraToolSubject(span.input),
  })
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
