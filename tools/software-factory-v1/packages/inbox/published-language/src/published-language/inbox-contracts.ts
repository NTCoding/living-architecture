import {
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { z } from 'zod'

/** @riviere-role published-language-enumeration */
export const ATTENTION_ITEM_KINDS = [
  'execution-suspended',
  'execution-anomaly',
  'prd-agent-reply',
  'stage-approval-ready',
  'change-request-ready-for-review',
] as const

/** @riviere-role published-language-enumeration-type */
export type AttentionItemKind = (typeof ATTENTION_ITEM_KINDS)[number]

/** @riviere-role published-language-enumeration */
export const ATTENTION_DEEP_LINK_SCREENS = [
  'execution',
  'planning-workspace',
  'planning-board',
] as const

/** @riviere-role published-language-enumeration-type */
export type AttentionDeepLinkScreen = (typeof ATTENTION_DEEP_LINK_SCREENS)[number]

/** @riviere-role published-language-data-structure */
export interface AttentionDeepLink {
  readonly screen: AttentionDeepLinkScreen
  readonly epicSlug?: string | undefined
  readonly issueNumber?: number | undefined
  readonly docType?: PlanningDocumentType | undefined
  readonly threadId?: string | undefined
}

/** @riviere-role published-language-data-structure */
export interface ExecutionSuspendedAttentionItem {
  readonly id: string
  readonly kind: 'execution-suspended'
  readonly urgencyRank: 1
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly runId: string
  readonly issueNumber: number
  readonly suspendedReason: string
}

/** @riviere-role published-language-data-structure */
export interface ExecutionAnomalyAttentionItem {
  readonly id: string
  readonly kind: 'execution-anomaly'
  readonly urgencyRank: 2
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly runId: string
  readonly issueNumber: number
  readonly anomalySummary: string
}

/** @riviere-role published-language-data-structure */
export interface PrdAgentReplyAttentionItem {
  readonly id: string
  readonly kind: 'prd-agent-reply'
  readonly urgencyRank: 2
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly timestamp: string
  readonly unread: boolean
  readonly docType: PlanningDocumentType
  readonly threadId?: string | undefined
  readonly editNoticeId?: string | undefined
}

/** @riviere-role published-language-data-structure */
export interface StageApprovalReadyAttentionItem {
  readonly id: string
  readonly kind: 'stage-approval-ready'
  readonly urgencyRank: 3
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly timestamp: string
  readonly unread: boolean
  readonly stage: 'prd-approval' | 'architecture-approval'
}

/** @riviere-role published-language-data-structure */
export interface ChangeRequestReadyAttentionItem {
  readonly id: string
  readonly kind: 'change-request-ready-for-review'
  readonly urgencyRank: 4
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly timestamp: string
  readonly unread: boolean
  readonly prNumber: number
  readonly prUrl: string
}

/** @riviere-role published-language-union */
export type AttentionItem =
  | ExecutionSuspendedAttentionItem
  | ExecutionAnomalyAttentionItem
  | PrdAgentReplyAttentionItem
  | StageApprovalReadyAttentionItem
  | ChangeRequestReadyAttentionItem

/** @riviere-role published-language-schema */
export interface InboxSnapshot {
  readonly unreadCount: number
  readonly items: readonly AttentionItem[]
}

const attentionDeepLinkSchema = z.object({
  screen: z.enum(ATTENTION_DEEP_LINK_SCREENS),
  epicSlug: z.string().min(1).optional(),
  issueNumber: z.number().int().positive().optional(),
  docType: z.enum(PLANNING_DOCUMENT_TYPES).optional(),
  threadId: z.string().min(1).optional(),
})

const attentionItemSchema = z.discriminatedUnion('kind', [
  z.object({
    id: z.string().min(1),
    kind: z.literal('execution-suspended'),
    urgencyRank: z.literal(1),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    runId: z.string().min(1),
    issueNumber: z.number().int().positive(),
    suspendedReason: z.string().min(1),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('execution-anomaly'),
    urgencyRank: z.literal(2),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    runId: z.string().min(1),
    issueNumber: z.number().int().positive(),
    anomalySummary: z.string().min(1),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('prd-agent-reply'),
    urgencyRank: z.literal(2),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    docType: z.enum(PLANNING_DOCUMENT_TYPES),
    threadId: z.string().min(1).optional(),
    editNoticeId: z.string().min(1).optional(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('stage-approval-ready'),
    urgencyRank: z.literal(3),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    stage: z.enum(['prd-approval', 'architecture-approval']),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('change-request-ready-for-review'),
    urgencyRank: z.literal(4),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    prNumber: z.number().int().positive(),
    prUrl: z.string().min(1),
  }),
])

const inboxSnapshotSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
  items: z.array(attentionItemSchema),
})

/** @riviere-role published-language-parser */
export function parseInboxSnapshot(input: unknown):
  | { readonly success: true; readonly data: InboxSnapshot }
  | {
      readonly success: false
      readonly issues: readonly string[]
    } {
  const result = inboxSnapshotSchema.safeParse(input)
  if (!result.success) {
    return {
      success: false,
      issues: result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    }
  }
  return {
    success: true,
    data: result.data,
  }
}
