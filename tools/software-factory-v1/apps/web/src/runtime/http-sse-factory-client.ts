import type {
  ExecutionRunSummary,
  RunReplyRequest,
  RunRequest,
} from '@software-factory/execution-telemetry-published-language'
import {
  parseExecutionRunSummary,
  parseRunSpansAndTokens,
  parseRunToolCalls,
  parseRunTranscripts,
  parseUsableModels,
} from '@software-factory/execution-telemetry-published-language'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'
import { parseInboxSnapshot } from '@software-factory/inbox-published-language'
import {
  parsePlanOnGitHub,
  type PlanOnGitHub,
} from '@software-factory/issue-tracking-published-language'
import type {
  AllEpicsBoard,
  ExecutionBoard,
  PlanningBoard,
  PlanningBoardGrouping,
  ShippedArchive,
} from '@software-factory/kanban-boards-published-language'
import {
  parseAllEpicsBoard,
  parseExecutionBoard,
  parsePlanningBoard,
  parseShippedArchive,
} from '@software-factory/kanban-boards-published-language'
import type {
  AgentEditNoticeSnapshot,
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import {
  parseAgentEditNoticeSnapshot,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  parsePlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { z } from 'zod'
import { anchorPayload, threadPath } from './comment-thread-request'
import { parseSavedDocumentResponse, readConflict } from './document-write-response'
import { parseEpicWorkspaceResponse } from './epic-workspace-response'
import { subscribeToFactoryEvents, type EventSourceLike } from './factory-event-stream'
import type {
  FactoryClient,
  FactoryCreateEpicPayload,
  FactoryCreateThreadPayload,
  FactoryDocumentWriteOutcome,
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
  FactoryRuntimeReport,
  FactoryStartedRun,
  FactoryTransitionStagePayload,
  FactoryWriteDocumentPayload,
} from './factory-client'
import {
  FactoryHttpError,
  FactoryUnreachableError,
  isConflictStatus,
  readFailure,
  unwrap,
} from './factory-http-error'
import { parseMilestoneTicketsResponse } from './milestone-tickets-response'
import { parseNotifyAgentResponse } from './notify-agent-response'
import { OrderedEpicWrites } from './ordered-epic-writes'
import { parseRuntimeReportResponse } from './runtime-report-response'
import {
  StalePageError,
  browserStalePageReloadParts,
  reloadStalePageOnce,
  type StalePageReloadParts,
} from './stale-page-reload'

export { FactoryHttpError }

const EVENTS_PATH = '/api/events'

/** @riviere-role ui-client */
export interface HttpSseFactoryClientOptions {
  readonly baseUrl?: string | undefined
  readonly eventSourceFactory?: ((url: string) => EventSourceLike) | undefined
  readonly stalePageReload?: StalePageReloadParts | undefined
}

const startedRunSchema: z.ZodType<FactoryStartedRun> = z.object({ notice: z.string().optional() })

function answersPath(epicSlug: string): string {
  return `/api/epics/${encodeURIComponent(epicSlug)}/questions/answers`
}

function answeredWithJson(response: Response): boolean {
  const contentType = response.headers.get('content-type')
  if (contentType === null) {
    return false
  }
  return contentType.toLowerCase().includes('json')
}

/** @riviere-role ui-client */
export class HttpSseFactoryClient implements FactoryClient {
  readonly runtimeMode = 'bff' as const
  readonly sourceLabel = 'local BFF (live artifacts)'
  private readonly epicWrites = new OrderedEpicWrites()

  constructor(private readonly options: HttpSseFactoryClientOptions = {}) {}

  async getAllEpicsBoard(): Promise<AllEpicsBoard> {
    return unwrap(parseAllEpicsBoard(await this.readJson('/api/boards/all-epics')), 'all epics')
  }

  async getPlanningBoard(grouping: PlanningBoardGrouping): Promise<PlanningBoard> {
    const path = `/api/boards/planning?grouping=${encodeURIComponent(grouping)}`
    return unwrap(parsePlanningBoard(await this.readJson(path)), 'planning board')
  }

  async getExecutionBoard(epicSlug?: string): Promise<ExecutionBoard> {
    const path =
      epicSlug === undefined
        ? '/api/boards/execution'
        : `/api/boards/execution?epic=${encodeURIComponent(epicSlug)}`
    return unwrap(parseExecutionBoard(await this.readJson(path)), 'execution board')
  }

  async listExecutionRuns(epicSlug?: string): Promise<readonly ExecutionRunSummary[]> {
    const path =
      epicSlug === undefined ? '/api/runs' : `/api/runs?epic=${encodeURIComponent(epicSlug)}`
    const runs = z.array(z.unknown()).safeParse(await this.readJson(path))
    if (!runs.success) {
      throw new FactoryHttpError(500, 'invalid-response', runs.error.message)
    }
    return runs.data.map((run) => unwrap(parseExecutionRunSummary(run), 'execution run'))
  }

  async getShippedArchive(): Promise<ShippedArchive> {
    return unwrap(
      parseShippedArchive(await this.readJson('/api/boards/shipped')),
      'shipped archive',
    )
  }

  async getInbox(): Promise<InboxSnapshot> {
    return unwrap(parseInboxSnapshot(await this.readJson('/api/inbox')), 'inbox')
  }

  async getEpicWorkspace(epicSlug: string): Promise<FactoryEpicWorkspaceData> {
    return parseEpicWorkspaceResponse(
      await this.readJson(`/api/epics/${encodeURIComponent(epicSlug)}`),
    )
  }

  async sendPlanningStageAnswers(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
    readonly answers: readonly PlanningQuestionAnswer[]
  }): Promise<PlanningStageQuestions> {
    const body = await this.readJson(answersPath(input.epicSlug), {
      method: 'POST',
      body: JSON.stringify({ stage: input.stage, answers: input.answers }),
    })
    return unwrap(parsePlanningStageQuestions(body), 'planning questions')
  }

  async readPlanningDocument(
    epicSlug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot> {
    const path = `/api/epics/${encodeURIComponent(epicSlug)}/docs/${docType}`
    return unwrap(parsePlanningDocumentSnapshot(await this.readJson(path)), 'planning document')
  }

  async getMilestoneTickets(epicSlug: string): Promise<FactoryMilestoneTicketsData> {
    return parseMilestoneTicketsResponse(
      await this.readJson(`/api/epics/${encodeURIComponent(epicSlug)}/tickets`),
    )
  }

  async getPlanOnGitHub(epicSlug: string): Promise<PlanOnGitHub> {
    return unwrap(
      parsePlanOnGitHub(
        await this.readJson(`/api/epics/${encodeURIComponent(epicSlug)}/plan-on-github`),
      ),
      'plan on GitHub',
    )
  }

  async putPlanOnGitHub(epicSlug: string): Promise<void> {
    await this.readJson(`/api/epics/${encodeURIComponent(epicSlug)}/plan-on-github`, {
      method: 'POST',
    })
  }

  async getRunSpansAndTokens(runId: string) {
    return unwrap(parseRunSpansAndTokens(await this.readJson(`/api/runs/${runId}/spans`)), 'spans')
  }

  async getRunToolCalls(runId: string) {
    return unwrap(parseRunToolCalls(await this.readJson(`/api/runs/${runId}/tool-calls`)), 'tools')
  }

  async getRunTranscripts(runId: string, agentId?: string) {
    const path =
      agentId === undefined
        ? `/api/runs/${runId}/transcripts`
        : `/api/runs/${runId}/transcripts?agentId=${encodeURIComponent(agentId)}`
    return unwrap(parseRunTranscripts(await this.readJson(path)), 'transcripts')
  }

  async listModels() {
    return unwrap(parseUsableModels(await this.readJson('/api/models')), 'models').models
  }

  async startRun(request: RunRequest): Promise<FactoryStartedRun> {
    return startedRunSchema.parse(await this.sendRunCommand('/api/runs', request))
  }

  async replyToRun(request: RunReplyRequest): Promise<void> {
    await this.sendRunCommand('/api/runs/replies', request)
  }

  async createEpic(payload: FactoryCreateEpicPayload): Promise<EpicSnapshot> {
    const body = await this.readJson('/api/epics', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return unwrap(parseEpicSnapshot(body), 'epic')
  }

  async writeDocument(payload: FactoryWriteDocumentPayload): Promise<FactoryDocumentWriteOutcome> {
    const response = await this.send(
      `/api/epics/${encodeURIComponent(payload.epicSlug)}/docs/${payload.docType}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          markdown: payload.markdown,
          expectedRevision: payload.expectedRevision,
          ...(payload.status === undefined ? {} : { status: payload.status }),
        }),
      },
    )
    if (isConflictStatus(response.status)) {
      return readConflict(response)
    }
    return parseSavedDocumentResponse(await response.json())
  }

  async transitionEpicStage(payload: FactoryTransitionStagePayload): Promise<EpicSnapshot> {
    const body = await this.readJson(`/api/epics/${encodeURIComponent(payload.epicSlug)}/stage`, {
      method: 'POST',
      body: JSON.stringify({
        action: payload.action,
        ...(payload.targetStage === undefined ? {} : { targetStage: payload.targetStage }),
        ...(payload.readRevision === undefined ? {} : { readRevision: payload.readRevision }),
      }),
    })
    return unwrap(parseEpicSnapshot(body), 'epic')
  }

  async createCommentThread(payload: FactoryCreateThreadPayload): Promise<CommentThreadSnapshot> {
    const body = await this.readJson(`/api/epics/${encodeURIComponent(payload.epicSlug)}/threads`, {
      method: 'POST',
      body: JSON.stringify({
        docType: payload.docType,
        anchor: anchorPayload(payload.anchor),
        body: payload.body,
      }),
    })
    return unwrap(parseCommentThreadSnapshot(body), 'comment thread')
  }

  async replyToCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
    readonly body: string
  }): Promise<CommentThreadSnapshot> {
    const path = threadPath(input.epicSlug, input.threadId, 'replies')
    const body = await this.readJson(path, {
      method: 'POST',
      body: JSON.stringify({ body: input.body }),
    })
    return unwrap(parseCommentThreadSnapshot(body), 'comment thread')
  }

  async resolveCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot> {
    const path = threadPath(input.epicSlug, input.threadId, 'resolve')
    const body = await this.readJson(path, { method: 'POST' })
    return unwrap(parseCommentThreadSnapshot(body), 'comment thread')
  }

  async markCommentThreadRead(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot> {
    const path = threadPath(input.epicSlug, input.threadId, 'read')
    const body = await this.readJson(path, { method: 'POST' })
    return unwrap(parseCommentThreadSnapshot(body), 'comment thread')
  }

  async reopenCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot> {
    const path = threadPath(input.epicSlug, input.threadId, 'reopen')
    const body = await this.readJson(path, { method: 'POST' })
    return unwrap(parseCommentThreadSnapshot(body), 'comment thread')
  }

  async acknowledgeAgentEdit(input: {
    readonly epicSlug: string
    readonly noticeId: string
  }): Promise<AgentEditNoticeSnapshot> {
    const path = `/api/epics/${encodeURIComponent(input.epicSlug)}/agent-edits/${encodeURIComponent(input.noticeId)}/acknowledge`
    const body = await this.readJson(path, { method: 'POST' })
    return unwrap(parseAgentEditNoticeSnapshot(body), 'agent edit notice')
  }

  async notifyAgent(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
  }): Promise<readonly AgentRequestSnapshot[]> {
    const path = `/api/epics/${encodeURIComponent(input.epicSlug)}/notify-agent`
    return parseNotifyAgentResponse(
      await this.readJson(path, {
        method: 'POST',
        body: JSON.stringify({ stage: input.stage }),
      }),
    )
  }

  async getRuntimeReport(): Promise<FactoryRuntimeReport> {
    return parseRuntimeReportResponse(await this.readJson('/api/runtime'))
  }

  subscribe(listener: (eventName: string) => void): () => void {
    return subscribeToFactoryEvents({
      url: this.urlOf(EVENTS_PATH),
      eventSourceFactory: this.options.eventSourceFactory,
      onEvent: listener,
    })
  }

  /** A run can take seconds to start, so it doesn't wait in the queue of the changes to an epic. */
  private async sendRunCommand(path: string, body: unknown): Promise<unknown> {
    const response = await this.requestOf(path, { method: 'POST', body: JSON.stringify(body) })
    if (!response.ok) {
      throw await readFailure(response)
    }
    return response.json()
  }

  private urlOf(path: string): string {
    if (this.options.baseUrl === undefined) {
      return path
    }
    return `${this.options.baseUrl}${path}`
  }

  private async readJson(path: string, init?: RequestInit): Promise<unknown> {
    const response = await this.send(path, init)
    if (!response.ok) {
      throw await readFailure(response)
    }
    if (!answeredWithJson(response)) {
      reloadStalePageOnce(this.options.stalePageReload ?? browserStalePageReloadParts())
      throw new StalePageError()
    }
    return response.json()
  }

  private async send(path: string, init?: RequestInit): Promise<Response> {
    const response = await this.answerOf(path, init)
    if (response.ok || isConflictStatus(response.status)) {
      return response
    }
    throw await readFailure(response)
  }

  private answerOf(path: string, init?: RequestInit): Promise<Response> {
    if (init === undefined) {
      return this.requestOf(path)
    }
    return this.epicWrites.send(() => this.requestOf(path, init))
  }

  private async requestOf(path: string, init?: RequestInit): Promise<Response> {
    try {
      return await fetch(this.urlOf(path), {
        ...init,
        ...(init?.body === undefined ? {} : { headers: { 'content-type': 'application/json' } }),
      })
    } catch (error) {
      throw new FactoryUnreachableError(
        error instanceof Error ? error.message : 'the browser couldn’t send the request',
      )
    }
  }
}
