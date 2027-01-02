import type {
  PlanningDocumentType,
  PlanningStage,
} from '@software-factory/planning-published-language'

/** @riviere-role published-language-enumeration */
export const ATTENTION_ITEM_KINDS = [
  'execution-suspended',
  'execution-failed',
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
  readonly timestamp: string
  readonly runId: string
  readonly issueNumber: number
}

/**
 * Everything that the agent wrote in an epic for the person. An epic has at most one.
 * @riviere-role published-language-data-structure
 */
export interface PrdAgentReplyAttentionItem {
  readonly id: string
  readonly kind: 'prd-agent-reply'
  readonly urgencyRank: 2
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug: string
  readonly timestamp: string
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
  readonly stage: PlanningStage
}

/** @riviere-role published-language-data-structure */
export interface ChangeRequestReadyAttentionItem {
  readonly id: string
  readonly kind: 'change-request-ready-for-review'
  readonly urgencyRank: 4
  readonly title: string
  readonly subtitle: string
  readonly deepLink: AttentionDeepLink
  readonly epicSlug?: string | undefined
  readonly timestamp: string
  readonly prNumber: number
  readonly prUrl: string
}

/** @riviere-role published-language-union */
export type AttentionItem =
  | ExecutionSuspendedAttentionItem
  | ExecutionFailedAttentionItem
  | PrdAgentReplyAttentionItem
  | StageApprovalReadyAttentionItem
  | ChangeRequestReadyAttentionItem
