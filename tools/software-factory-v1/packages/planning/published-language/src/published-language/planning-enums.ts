/** @riviere-role published-language-enumeration */
export const PLANNING_STAGES = [
  'problem-definition',
  'solution-exploration',
  'prd-drafting',
  'prd-approval',
  'architecture-drafting',
  'architecture-approval',
  'dogfooding',
  'delivery-planning',
  'task-creation',
  'planning-complete',
] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningStage = (typeof PLANNING_STAGES)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_DOCUMENT_TYPES = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery',
] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningDocumentType = (typeof PLANNING_DOCUMENT_TYPES)[number]

/** @riviere-role published-language-enumeration */
export const ARCHIVE_STATES = ['active', 'shipped'] as const

/** @riviere-role published-language-enumeration-type */
export type ArchiveState = (typeof ARCHIVE_STATES)[number]

/** @riviere-role published-language-enumeration */
export const DOCUMENT_STATUSES = ['draft', 'in-review', 'approved', 'missing'] as const

/** @riviere-role published-language-enumeration-type */
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

/** @riviere-role published-language-enumeration */
export const THREAD_ANCHOR_STATES = ['attached', 'detached'] as const

/** @riviere-role published-language-enumeration-type */
export type ThreadAnchorState = (typeof THREAD_ANCHOR_STATES)[number]

/** @riviere-role published-language-enumeration */
export const THREAD_STATUSES = ['open', 'resolved'] as const

/** @riviere-role published-language-enumeration-type */
export type ThreadStatus = (typeof THREAD_STATUSES)[number]

/** @riviere-role published-language-enumeration */
export const AGENT_EDIT_KINDS = ['applied', 'proposed'] as const

/** @riviere-role published-language-enumeration-type */
export type AgentEditKind = (typeof AGENT_EDIT_KINDS)[number]

/** @riviere-role published-language-enumeration */
export const PLANNING_AUTHOR_ROLES = ['human', 'agent'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningAuthorRole = (typeof PLANNING_AUTHOR_ROLES)[number]

/** @riviere-role published-language-enumeration */
export const AGENT_REQUEST_JOBS = [
  'stage-moved',
  'answers-sent',
  'comment-raised',
  'agent-notified',
] as const

/** @riviere-role published-language-enumeration-type */
export type AgentRequestJob = (typeof AGENT_REQUEST_JOBS)[number]
