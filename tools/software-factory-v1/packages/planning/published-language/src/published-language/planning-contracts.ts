import { z } from 'zod'
import {
  PLANNING_STAGE_RAIL_STATES,
  PLANNING_WAITING_PARTIES,
  type PlanningStagePhase,
  type PlanningStageRailRow,
} from './planning-stage-definitions'
import {
  AGENT_EDIT_KINDS,
  ARCHIVE_STATES,
  DOCUMENT_STATUSES,
  PLANNING_AUTHOR_ROLES,
  PLANNING_DOCUMENT_TYPES,
  PLANNING_STAGES,
  THREAD_ANCHOR_STATES,
  THREAD_STATUSES,
  type AgentEditKind,
  type ArchiveState,
  type DocumentStatus,
  type PlanningAuthorRole,
  type PlanningDocumentType,
  type PlanningStage,
  type ThreadAnchorState,
  type ThreadStatus,
} from './planning-enums'

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const codeSchema = z.string().regex(/^EP-\d+$/)

const textPassageAnchorSchema = z.object({
  quote: z.string().min(1),
  prefix: z.string(),
  suffix: z.string(),
  headingPath: z.string().min(1),
})

const planningStagePhaseSchema = z.union([
  z.object({
    status: z.literal('preparing'),
    preparation: z.literal('questionnaire'),
    waitingOn: z.enum(PLANNING_WAITING_PARTIES),
  }),
  z.object({
    status: z.literal('preparing'),
    preparation: z.literal('first-draft'),
    waitingOn: z.literal('agent'),
  }),
  z.object({ status: z.literal('drafting') }),
])

const planningStageRailRowSchema = z.object({
  stage: z.enum(PLANNING_STAGES),
  ordinal: z.number().int().positive(),
  label: z.string().min(1),
  agentWork: z.string().min(1),
  state: z.enum(PLANNING_STAGE_RAIL_STATES),
  documentType: z.enum(PLANNING_DOCUMENT_TYPES).optional(),
  phase: planningStagePhaseSchema.optional(),
})

const commentMessageSchema = z.object({
  id: z.string().min(1),
  author: z.enum(PLANNING_AUTHOR_ROLES),
  body: z.string().min(1),
  createdAt: z.string().min(1),
})

const commentThreadSchema = z.object({
  id: z.string().min(1),
  epicSlug: slugSchema,
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  anchor: textPassageAnchorSchema,
  anchorState: z.enum(THREAD_ANCHOR_STATES),
  status: z.enum(THREAD_STATUSES),
  lastReadMessageId: z.string().min(1).optional(),
  messages: z.array(commentMessageSchema),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
})

const agentEditNoticeSchema = z.object({
  id: z.string().min(1),
  epicSlug: slugSchema,
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  kind: z.enum(AGENT_EDIT_KINDS),
  summary: z.string().min(1),
  threadId: z.string().min(1).optional(),
  createdAt: z.string().min(1),
  acknowledged: z.boolean(),
})

const planningDocumentSchema = z.object({
  epicSlug: slugSchema,
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  title: z.string().min(1),
  markdown: z.string(),
  revision: z.string().min(1),
  status: z.enum(DOCUMENT_STATUSES),
  updatedAt: z.string().min(1),
})

const epicSnapshotSchema = z.object({
  slug: slugSchema,
  code: codeSchema,
  title: z.string().min(1),
  summary: z.string(),
  stage: z.enum(PLANNING_STAGES),
  archiveState: z.enum(ARCHIVE_STATES),
  githubMilestone: z.string().optional(),
  githubIssueNumbers: z.array(z.number().int().positive()),
  updatedAt: z.string().min(1),
})

const epicSummarySchema = z.object({
  slug: slugSchema,
  code: codeSchema,
  title: z.string().min(1),
  summary: z.string(),
  stage: z.enum(PLANNING_STAGES),
  phase: planningStagePhaseSchema.optional(),
  archiveState: z.enum(ARCHIVE_STATES),
  openThreadCount: z.number().int().nonnegative(),
  unreadAgentEditCount: z.number().int().nonnegative(),
  activeDocType: z.enum(PLANNING_DOCUMENT_TYPES),
  githubMilestone: z.string().optional(),
  githubIssueNumbers: z.array(z.number().int().positive()),
  updatedAt: z.string().min(1),
})

/** @riviere-role published-language-schema */
export interface TextPassageAnchor {
  readonly quote: string
  readonly prefix: string
  readonly suffix: string
  readonly headingPath: string
}

/** @riviere-role published-language-data-structure */
export interface CommentMessageSnapshot {
  readonly id: string
  readonly author: PlanningAuthorRole
  readonly body: string
  readonly createdAt: string
}

/** @riviere-role published-language-schema */
export interface CommentThreadSnapshot {
  readonly id: string
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly anchor: TextPassageAnchor
  readonly anchorState: ThreadAnchorState
  readonly status: ThreadStatus
  readonly lastReadMessageId?: string | undefined
  readonly messages: readonly CommentMessageSnapshot[]
  readonly createdAt: string
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface AgentEditNoticeSnapshot {
  readonly id: string
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly kind: AgentEditKind
  readonly summary: string
  readonly threadId?: string | undefined
  readonly createdAt: string
  readonly acknowledged: boolean
}

/** @riviere-role published-language-schema */
export interface PlanningDocumentSnapshot {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly title: string
  readonly markdown: string
  readonly revision: string
  readonly status: DocumentStatus
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface EpicSnapshot {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly archiveState: ArchiveState
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
  readonly updatedAt: string
}

/** @riviere-role published-language-schema */
export interface EpicSummary {
  readonly slug: string
  readonly code: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly phase?: PlanningStagePhase | undefined
  readonly archiveState: ArchiveState
  readonly openThreadCount: number
  readonly unreadAgentEditCount: number
  readonly activeDocType: PlanningDocumentType
  readonly githubMilestone?: string | undefined
  readonly githubIssueNumbers: readonly number[]
  readonly updatedAt: string
}

/** @riviere-role published-language-data-structure */
export interface WritePlanningDocumentStoreInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly markdown: string
  readonly expectedRevision: string
  readonly nextRevision: string
  readonly status?: DocumentStatus
  readonly updatedAt: string
}

/** @riviere-role published-language-union */
export type WritePlanningDocumentStoreResult =
  | {
      readonly status: 'saved'
      readonly document: PlanningDocumentSnapshot
    }
  | {
      readonly status: 'conflict'
      readonly expectedRevision: string
      readonly actualRevision: string
      readonly currentDocument: PlanningDocumentSnapshot
    }
  | {
      readonly status: 'not-found'
    }

function formatZodIssues(issues: readonly z.core.$ZodIssue[]): readonly string[] {
  return issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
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
  return { success: false, issues: formatZodIssues(parsed.error.issues) }
}

/** @riviere-role published-language-parser */
export function parseTextPassageAnchor(
  value: unknown,
):
  | { readonly success: true; readonly data: TextPassageAnchor }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(textPassageAnchorSchema, value)
}

/** @riviere-role published-language-parser */
export function parseCommentThreadSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: CommentThreadSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(commentThreadSchema, value)
}

/** @riviere-role published-language-parser */
export function parsePlanningStageRailRow(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningStageRailRow }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(planningStageRailRowSchema, value)
}

/** @riviere-role published-language-parser */
export function parseAgentEditNoticeSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: AgentEditNoticeSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(agentEditNoticeSchema, value)
}

/** @riviere-role published-language-parser */
export function parsePlanningDocumentSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningDocumentSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(planningDocumentSchema, value)
}

/** @riviere-role published-language-parser */
export function parseEpicSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: EpicSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(epicSnapshotSchema, value)
}

/** @riviere-role published-language-parser */
export function parseEpicSummary(
  value: unknown,
):
  | { readonly success: true; readonly data: EpicSummary }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(epicSummarySchema, value)
}
