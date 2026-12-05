import { z } from 'zod'
import { PLANNING_DOCUMENT_TYPES, type PlanningDocumentType } from './planning-document'

/** @riviere-role published-language-enumeration */
export const PLANNING_AUTHOR_ROLES = ['human', 'agent'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningAuthorRole = (typeof PLANNING_AUTHOR_ROLES)[number]

/** @riviere-role published-language-enumeration */
export const THREAD_STATUSES = ['open', 'resolved'] as const

/** @riviere-role published-language-enumeration-type */
export type ThreadStatus = (typeof THREAD_STATUSES)[number]

/** @riviere-role published-language-enumeration */
export const THREAD_ANCHOR_STATES = ['attached', 'detached'] as const

/** @riviere-role published-language-enumeration-type */
export type ThreadAnchorState = (typeof THREAD_ANCHOR_STATES)[number]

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

const textPassageAnchorSchema = z.object({
  quote: z.string().min(1),
  prefix: z.string(),
  suffix: z.string(),
  headingPath: z.string().min(1),
})

const commentMessageSchema = z.object({
  id: z.string().min(1),
  author: z.enum(PLANNING_AUTHOR_ROLES),
  body: z.string().min(1),
  createdAt: z.string().min(1),
})

const commentThreadSchema = z.object({
  id: z.string().min(1),
  epicSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  anchor: textPassageAnchorSchema,
  anchorState: z.enum(THREAD_ANCHOR_STATES),
  status: z.enum(THREAD_STATUSES),
  lastReadMessageId: z.string().min(1).optional(),
  messages: z.array(commentMessageSchema),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
})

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
