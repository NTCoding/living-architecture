import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import {
  parseExecutionRunSummary,
  parseRunSpansAndTokens,
  parseRunToolCalls,
  parseRunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'
import { parseInboxSnapshot } from '@software-factory/inbox-published-language'
import {
  parseChangeRequest,
  parseMilestoneTicketGroup,
  parseTrackedTicket,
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
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningQuestion,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import {
  parseAgentEditNoticeSnapshot,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  parsePlanningQuestion,
  parsePlanningStageQuestions,
  parsePlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { z } from 'zod'
import { subscribeToFactoryEvents, type EventSourceLike } from './factory-event-stream'
import type {
  FactoryClient,
  FactoryCreateEpicPayload,
  FactoryCreateThreadPayload,
  FactoryDocumentWriteOutcome,
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
  FactoryTransitionStagePayload,
  FactoryWriteDocumentPayload,
} from './factory-client'

const EVENTS_PATH = '/api/events'
const CONFLICT_STATUS = 409

const ticketAvailabilitySchema = z.union([
  z.object({ status: z.literal('available') }),
  z.object({ status: z.literal('unavailable'), reason: z.string() }),
])

const epicWorkspaceSchema = z.object({
  epic: z.unknown(),
  stageRail: z.array(z.unknown()),
  documents: z.array(z.unknown()),
  threads: z.array(z.unknown()),
  agentEdits: z.array(z.unknown()),
  questions: z.array(z.unknown()),
})

const milestoneTicketsSchema = z.object({
  epicSlug: z.string().min(1),
  deliveryPlan: z.enum(['present', 'missing']),
  availability: ticketAvailabilitySchema,
  milestones: z.array(z.unknown()),
  unassignedTickets: z.array(z.unknown()),
  changeRequests: z.array(z.unknown()),
})

const savedDocumentSchema = z.object({
  status: z.literal('saved'),
  document: z.unknown(),
  detachedThreadIds: z.array(z.string()),
})

const conflictSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
})

const runtimeEnvironmentSchema = z.object({
  environment: z.enum(['sandbox', 'repository']),
})

/** @riviere-role ui-client */
export interface HttpSseFactoryClientOptions {
  readonly baseUrl?: string | undefined
  readonly eventSourceFactory?: ((url: string) => EventSourceLike) | undefined
}

/** @riviere-role ui-client */
export class FactoryHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'FactoryHttpError'
  }
}

type Parsed<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] }

function questionPath(epicSlug: string, questionId: string, action: string): string {
  return `/api/epics/${encodeURIComponent(epicSlug)}/questions/${encodeURIComponent(questionId)}/${action}`
}

function unwrap<T>(parsed: Parsed<T>, path: string): T {
  if (parsed.success) {
    return parsed.data
  }
  throw new FactoryHttpError(500, 'invalid-response', `${path}: ${parsed.issues.join('; ')}`)
}

/** @riviere-role ui-client */
export class HttpSseFactoryClient implements FactoryClient {
  readonly runtimeMode = 'bff' as const
  readonly sourceLabel = 'local BFF (live artifacts)'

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
    const parsed = epicWorkspaceSchema.safeParse(
      await this.readJson(`/api/epics/${encodeURIComponent(epicSlug)}`),
    )
    if (!parsed.success) {
      throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
    }
    return {
      epic: unwrap(parseEpicSnapshot(parsed.data.epic), 'epic'),
      stageRail: parsed.data.stageRail.map((row) =>
        unwrap(parsePlanningStageRailRow(row), 'planning stage rail row'),
      ),
      documents: parsed.data.documents.map((document) =>
        unwrap(parsePlanningDocumentSnapshot(document), 'planning document'),
      ),
      threads: parsed.data.threads.map((thread) =>
        unwrap(parseCommentThreadSnapshot(thread), 'comment thread'),
      ),
      agentEdits: parsed.data.agentEdits.map((notice) =>
        unwrap(parseAgentEditNoticeSnapshot(notice), 'agent edit notice'),
      ),
      questions: parsed.data.questions.map((questions) =>
        unwrap(parsePlanningStageQuestions(questions), 'planning questions'),
      ),
    }
  }

  async answerPlanningQuestion(input: {
    readonly epicSlug: string
    readonly questionId: string
    readonly answer: string
  }): Promise<PlanningQuestion> {
    const path = questionPath(input.epicSlug, input.questionId, 'answer')
    const body = await this.readJson(path, {
      method: 'POST',
      body: JSON.stringify({ answer: input.answer }),
    })
    return unwrap(parsePlanningQuestion(body), 'planning question')
  }

  async clearPlanningQuestionAnswer(input: {
    readonly epicSlug: string
    readonly questionId: string
  }): Promise<PlanningQuestion> {
    const path = questionPath(input.epicSlug, input.questionId, 'clear')
    const body = await this.readJson(path, { method: 'POST' })
    return unwrap(parsePlanningQuestion(body), 'planning question')
  }

  async readPlanningDocument(
    epicSlug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot> {
    const path = `/api/epics/${encodeURIComponent(epicSlug)}/docs/${docType}`
    return unwrap(parsePlanningDocumentSnapshot(await this.readJson(path)), 'planning document')
  }

  async getMilestoneTickets(input: {
    readonly epicSlug: string
    readonly deliveryMarkdown?: string | undefined
    readonly githubMilestone?: string | undefined
    readonly githubIssueNumbers: readonly number[]
  }): Promise<FactoryMilestoneTicketsData> {
    const parsed = milestoneTicketsSchema.safeParse(
      await this.readJson(`/api/epics/${encodeURIComponent(input.epicSlug)}/tickets`),
    )
    if (!parsed.success) {
      throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
    }
    return {
      epicSlug: parsed.data.epicSlug,
      deliveryPlan: parsed.data.deliveryPlan,
      availability: parsed.data.availability,
      milestones: parsed.data.milestones.map((group) =>
        unwrap(parseMilestoneTicketGroup(group), 'milestone group'),
      ),
      unassignedTickets: parsed.data.unassignedTickets.map((ticket) =>
        unwrap(parseTrackedTicket(ticket), 'tracked ticket'),
      ),
      changeRequests: parsed.data.changeRequests.map((request) =>
        unwrap(parseChangeRequest(request), 'change request'),
      ),
    }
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
    if (response.status === CONFLICT_STATUS) {
      return readConflict(response)
    }
    const parsed = savedDocumentSchema.safeParse(await response.json())
    if (!parsed.success) {
      throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
    }
    const saved = parsed.data
    return {
      status: 'saved',
      document: unwrap(parsePlanningDocumentSnapshot(saved.document), 'planning document'),
      detachedThreadIds: saved.detachedThreadIds,
    }
  }

  async transitionEpicStage(payload: FactoryTransitionStagePayload): Promise<EpicSnapshot> {
    const body = await this.readJson(`/api/epics/${encodeURIComponent(payload.epicSlug)}/stage`, {
      method: 'POST',
      body: JSON.stringify({
        action: payload.action,
        ...(payload.targetStage === undefined ? {} : { targetStage: payload.targetStage }),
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

  async getRuntimeEnvironment(): Promise<'sandbox' | 'repository'> {
    const parsed = runtimeEnvironmentSchema.safeParse(await this.readJson('/api/runtime'))
    if (!parsed.success) {
      throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
    }
    return parsed.data.environment
  }

  subscribe(listener: (eventName: string) => void): () => void {
    return subscribeToFactoryEvents({
      url: this.urlOf(EVENTS_PATH),
      eventSourceFactory: this.options.eventSourceFactory,
      onEvent: listener,
    })
  }

  private urlOf(path: string): string {
    if (this.options.baseUrl === undefined) {
      return path
    }
    return `${this.options.baseUrl}${path}`
  }

  private async readJson(path: string, init?: RequestInit): Promise<unknown> {
    const response = await this.send(path, init)
    return response.json()
  }

  private async send(path: string, init?: RequestInit): Promise<Response> {
    const response = await fetch(this.urlOf(path), {
      ...init,
      ...(init?.body === undefined ? {} : { headers: { 'content-type': 'application/json' } }),
    })
    if (response.ok) {
      return response
    }
    if (response.status === CONFLICT_STATUS) {
      return response
    }
    throw new FactoryHttpError(response.status, 'request-failed', await response.text())
  }
}

function anchorPayload(anchor: TextPassageAnchor): TextPassageAnchor {
  return {
    quote: anchor.quote,
    prefix: anchor.prefix,
    suffix: anchor.suffix,
    headingPath: anchor.headingPath,
  }
}

function threadPath(epicSlug: string, threadId: string, action: string): string {
  return `/api/epics/${encodeURIComponent(epicSlug)}/threads/${encodeURIComponent(threadId)}/${action}`
}

async function readConflict(response: Response): Promise<FactoryDocumentWriteOutcome> {
  const parsed = conflictSchema.safeParse(await response.json())
  if (!parsed.success) {
    throw new FactoryHttpError(CONFLICT_STATUS, 'conflict', parsed.error.message)
  }
  return { status: 'conflict', message: parsed.data.error.message }
}
