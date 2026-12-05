import { z } from 'zod'
import { PLANNING_DOCUMENT_TYPES, type PlanningDocumentType } from './planning-document'

/** @riviere-role published-language-enumeration */
export const AGENT_EDIT_KINDS = ['applied', 'proposed'] as const

/** @riviere-role published-language-enumeration-type */
export type AgentEditKind = (typeof AGENT_EDIT_KINDS)[number]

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

const agentEditNoticeSchema = z.object({
  id: z.string().min(1),
  epicSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  kind: z.enum(AGENT_EDIT_KINDS),
  summary: z.string().min(1),
  threadId: z.string().min(1).optional(),
  createdAt: z.string().min(1),
  acknowledged: z.boolean(),
})

/** @riviere-role published-language-parser */
export function parseAgentEditNoticeSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: AgentEditNoticeSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = agentEditNoticeSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
