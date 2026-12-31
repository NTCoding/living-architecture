import {
  ElapsedTime,
  ExecutionRun,
  RecordedWorkflowStep,
} from '@software-factory/execution-telemetry-domain-model'
import {
  RunId,
  type ExecutionRunSummary,
  type RunSpansAndTokens,
  type RunToolCalls,
  type RunTranscripts,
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
import type { MastraWorkflowRunRecord } from '../../../../infra/external-clients/mastra-sqlite/mastra-workflow-run'
import type { TelemetryStorageClient } from './telemetry-storage-client'

const IMPLEMENTATION_WORKFLOW_NAME = 'start-implementation'

/** @riviere-role data-access-storage */
export class MastraSqliteTelemetryStorageClient implements TelemetryStorageClient {
  constructor(private readonly client: MastraSqliteClient) {}

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    const newestRunByIssue = new Map<number, MastraWorkflowRunRecord>()
    this.client.listWorkflowRuns(IMPLEMENTATION_WORKFLOW_NAME).forEach((run) => {
      const issueNumber = RunId.parse(run.runId).issueNumber()
      if (issueNumber !== undefined && !newestRunByIssue.has(issueNumber)) {
        newestRunByIssue.set(issueNumber, run)
      }
    })
    return Array.from(newestRunByIssue, ([issueNumber, run]) => this.summaryOf(run, issueNumber))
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

  private summaryOf(run: MastraWorkflowRunRecord, issueNumber: number): ExecutionRunSummary {
    return ExecutionRun.fromRecording({
      runId: run.runId,
      issueNumber,
      ended: run.endedAt !== null,
      updatedAt: run.updatedAt,
      recordedSteps: this.client.listWorkflowSteps(run.runId).map((span) =>
        RecordedWorkflowStep.fromRecording({
          workflowStepName: parseMastraSpanLabel(span.name),
          startedAt: span.startedAt,
          endedAt: span.endedAt,
          runLastActiveAt: lastActiveAt(run),
          failed: span.errorPreview !== null,
        }),
      ),
    }).toSummary()
  }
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
