import {
  PLANNING_DOCUMENT_TYPES,
  PLANNING_STAGES,
} from '@software-factory/planning-published-language'
import { z } from 'zod'
import { ATTENTION_DEEP_LINK_SCREENS, type AttentionItem } from './attention-item'

/** @riviere-role published-language-schema */
export interface InboxSnapshot {
  readonly unreadCount: number
  readonly items: readonly AttentionItem[]
  /** Why GitHub gave no answer. The tickets and the pull requests are missing then. */
  readonly issueTrackerUnavailableReason?: string | undefined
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
    epicTitle: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    runId: z.string().min(1),
    issueNumber: z.number().int().positive(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('execution-failed'),
    urgencyRank: z.literal(1),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1).optional(),
    epicTitle: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    runId: z.string().min(1),
    issueNumber: z.number().int().positive(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('execution-anomaly'),
    urgencyRank: z.literal(4),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1).optional(),
    epicTitle: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    runId: z.string().min(1),
    issueNumber: z.number().int().positive(),
    anomalySummary: z.string().min(1),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('prd-agent-reply'),
    urgencyRank: z.literal(3),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1),
    epicTitle: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    docType: z.enum(PLANNING_DOCUMENT_TYPES),
    threadId: z.string().min(1).optional(),
    editNoticeId: z.string().min(1).optional(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.enum(['stage-questions-ready', 'stage-approval-ready']),
    urgencyRank: z.literal(2),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1),
    epicTitle: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    stage: z.enum(PLANNING_STAGES),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal('change-request-ready-for-review'),
    urgencyRank: z.literal(2),
    title: z.string().min(1),
    subtitle: z.string().min(1),
    deepLink: attentionDeepLinkSchema,
    epicSlug: z.string().min(1).optional(),
    epicTitle: z.string().min(1).optional(),
    timestamp: z.string().min(1),
    unread: z.boolean(),
    prNumber: z.number().int().positive(),
    prUrl: z.string().min(1),
  }),
])

const inboxSnapshotSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
  items: z.array(attentionItemSchema),
  issueTrackerUnavailableReason: z.string().min(1).optional(),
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
