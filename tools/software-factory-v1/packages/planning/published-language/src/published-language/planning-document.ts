import { z } from 'zod'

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

/**
 * What a person calls each document, in the middle of a sentence.
 * @riviere-role published-language-enumeration
 */
export const PLANNING_DOCUMENT_NAMES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem definition',
  'solution-exploration': 'solution exploration',
  prd: 'PRD',
  architecture: 'architecture',
  dogfooding: 'dogfooding plan',
  delivery: 'delivery plan',
}

/** @riviere-role published-language-enumeration */
export const DOCUMENT_STATUSES = ['draft', 'approved', 'missing'] as const

/** @riviere-role published-language-enumeration-type */
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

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

const planningDocumentSchema = z.object({
  epicSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  docType: z.enum(PLANNING_DOCUMENT_TYPES),
  title: z.string().min(1),
  markdown: z.string(),
  revision: z.string().min(1),
  status: z.enum(DOCUMENT_STATUSES),
  updatedAt: z.string().min(1),
})

/** @riviere-role published-language-parser */
export function parsePlanningDocumentSnapshot(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningDocumentSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = planningDocumentSchema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}
