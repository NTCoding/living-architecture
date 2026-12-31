import {
  parseChangeRequest,
  parseMilestoneTicketGroup,
  parseTrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type {
  AgentRequestSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import {
  parseAgentEditNoticeSnapshot,
  parseAgentRequest,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  parsePlanningStageQuestions,
  parsePlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { z } from 'zod'
import type {
  FactoryDocumentWriteOutcome,
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
  FactoryRuntimeReport,
} from './factory-client'

const CONFLICT_STATUS = 409
const NOT_FOUND_STATUS = 404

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
  agentRequests: z.array(z.unknown()).optional(),
})

const notifyAgentSchema = z.object({
  agentRequests: z.array(z.unknown()),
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

const errorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
})

const runtimeReportSchema = z.object({
  environment: z.enum(['sandbox', 'repository']),
  agentMode: z.enum(['connected', 'pi']),
  agentLastSeenAt: z.iso.datetime().nullable(),
})

/**
 * @riviere-role ui-client
 * A factory that is not listening, or that dropped the connection, answers nothing at all. Naming
 * that apart from the answers it does give lets a page wait for a factory that is starting instead
 * of reporting a record that is missing.
 */
export class FactoryUnreachableError extends Error {
  constructor(reason: string) {
    super(`The factory could not be reached: ${reason}`)
    this.name = 'FactoryUnreachableError'
  }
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

/** @riviere-role ui-client */
export function isConflictStatus(status: number): boolean {
  return status === CONFLICT_STATUS
}

/** @riviere-role ui-client */
export function isNotFoundStatus(status: number): boolean {
  return status === NOT_FOUND_STATUS
}

/** @riviere-role ui-client */
export function answersPath(epicSlug: string): string {
  return `/api/epics/${encodeURIComponent(epicSlug)}/questions/answers`
}

/** @riviere-role ui-client */
export function unwrap<T>(parsed: Parsed<T>, path: string): T {
  if (parsed.success) {
    return parsed.data
  }
  throw new FactoryHttpError(500, 'invalid-response', `${path}: ${parsed.issues.join('; ')}`)
}

/** @riviere-role ui-client */
export function anchorPayload(anchor: TextPassageAnchor): TextPassageAnchor {
  return {
    quote: anchor.quote,
    prefix: anchor.prefix,
    suffix: anchor.suffix,
    headingPath: anchor.headingPath,
  }
}

/** @riviere-role ui-client */
export function threadPath(epicSlug: string, threadId: string, action: string): string {
  return `/api/epics/${encodeURIComponent(epicSlug)}/threads/${encodeURIComponent(threadId)}/${action}`
}

/** @riviere-role ui-client */
export function parseEpicWorkspaceResponse(raw: unknown): FactoryEpicWorkspaceData {
  const parsed = epicWorkspaceSchema.safeParse(raw)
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
    agentRequests: (parsed.data.agentRequests ?? []).map((request) =>
      unwrap(parseAgentRequest(request), 'agent request'),
    ),
  }
}

/** @riviere-role ui-client */
export function parseNotifyAgentResponse(raw: unknown): readonly AgentRequestSnapshot[] {
  const parsed = notifyAgentSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return parsed.data.agentRequests.map((request) =>
    unwrap(parseAgentRequest(request), 'agent request'),
  )
}

/** @riviere-role ui-client */
export function parseMilestoneTicketsResponse(raw: unknown): FactoryMilestoneTicketsData {
  const parsed = milestoneTicketsSchema.safeParse(raw)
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

/** @riviere-role ui-client */
export function parseSavedDocumentResponse(raw: unknown): FactoryDocumentWriteOutcome {
  const parsed = savedDocumentSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return {
    status: 'saved',
    document: unwrap(parsePlanningDocumentSnapshot(parsed.data.document), 'planning document'),
    detachedThreadIds: parsed.data.detachedThreadIds,
  }
}

/** @riviere-role ui-client */
export function parseRuntimeReportResponse(raw: unknown): FactoryRuntimeReport {
  const parsed = runtimeReportSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return {
    environment: parsed.data.environment,
    agentMode: parsed.data.agentMode,
    agentLastSeenAt: parsed.data.agentLastSeenAt,
  }
}

async function jsonOrUndefined(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/**
 * @riviere-role ui-client
 * The failure the factory named, read from the body it answered with, so the page can show the
 * sentence the server wrote instead of the status a fetch call reported.
 */
export async function readFailure(response: Response): Promise<FactoryHttpError> {
  const parsed = errorResponseSchema.safeParse(await jsonOrUndefined(response))
  if (!parsed.success) {
    return new FactoryHttpError(
      response.status,
      'request-failed',
      `The factory answered ${String(response.status)} without a failure it could read.`,
    )
  }
  return new FactoryHttpError(response.status, parsed.data.error.code, parsed.data.error.message)
}

/**
 * @riviere-role ui-client
 * A document can be refused because somebody else saved it first, which the page can recover from,
 * or for a reason of the factory itself, such as read only mode, which is a failure like any other.
 */
export async function readConflict(response: Response): Promise<FactoryDocumentWriteOutcome> {
  const failure = await readFailure(response)
  if (failure.code !== 'conflict') {
    throw failure
  }
  return { status: 'conflict' }
}
