import type {
  PlanningDocumentType,
  PlanningStage,
} from '@software-factory/planning-published-language'

/** @riviere-role published-language-enumeration */
export const ATTENTION_ITEM_KINDS = [
  'execution-suspended',
  'execution-failed',
  'execution-anomaly',
  'prd-agent-reply',
  'stage-questions-ready',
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
  readonly epicTitle?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly runId: string
  readonly issueNumber: number
}

/** @riviere-role published-language-data-structure */
export interface ExecutionFailedAttentionItem {
  readonly id: string
  readonly kind: 'execution-failed'
  readonly urgencyRank: 1
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug?: string | undefined
  readonly epicTitle?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly runId: string
  readonly issueNumber: number
}

/** @riviere-role published-language-data-structure */
export interface ExecutionAnomalyAttentionItem {
  readonly id: string
  readonly kind: 'execution-anomaly'
  readonly urgencyRank: 4
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug?: string | undefined
  readonly epicTitle?: string | undefined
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
  readonly urgencyRank: 3
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly epicTitle?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly docType: PlanningDocumentType
  readonly threadId?: string | undefined
  readonly editNoticeId?: string | undefined
}

/** @riviere-role published-language-data-structure */
export interface StageQuestionsReadyAttentionItem {
  readonly id: string
  readonly kind: 'stage-questions-ready'
  readonly urgencyRank: 2
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly epicTitle?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly stage: PlanningStage
}

/** @riviere-role published-language-data-structure */
export interface StageApprovalReadyAttentionItem {
  readonly id: string
  readonly kind: 'stage-approval-ready'
  readonly urgencyRank: 2
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly epicTitle?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly stage: PlanningStage
}

/** @riviere-role published-language-data-structure */
export interface ChangeRequestReadyAttentionItem {
  readonly id: string
  readonly kind: 'change-request-ready-for-review'
  readonly urgencyRank: 2
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug?: string | undefined
  readonly epicTitle?: string | undefined
  readonly timestamp: string
  readonly unread: boolean
  readonly prNumber: number
  readonly prUrl: string
}

/** @riviere-role published-language-union */
export type AttentionItem =
  | ExecutionSuspendedAttentionItem
  | ExecutionFailedAttentionItem
  | ExecutionAnomalyAttentionItem
  | PrdAgentReplyAttentionItem
  | StageQuestionsReadyAttentionItem
  | StageApprovalReadyAttentionItem
  | ChangeRequestReadyAttentionItem
