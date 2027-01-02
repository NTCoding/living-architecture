import { z } from 'zod'
import { PLANNING_STAGES, type PlanningStage } from './planning-stage'

const planningQuestionDocumentSchema = z.object({
  title: z.string().min(1),
  markdown: z.string().min(1),
})

const planningQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  round: z.number().int().positive(),
  why: z.string().optional(),
  documents: z.array(planningQuestionDocumentSchema).optional(),
  answer: z.string().min(1).optional(),
  answeredAt: z.string().min(1).optional(),
})

const planningStageQuestionsSchema = z.object({
  epicSlug: z.string().min(1),
  stage: z.enum(PLANNING_STAGES),
  questions: z.array(planningQuestionSchema),
  updatedAt: z.string().min(1),
})

/**
 * What the person reads before they can answer a question, such as the full text of an option.
 * @riviere-role published-language-schema
 */
export interface PlanningQuestionDocument {
  readonly title: string
  readonly markdown: string
}

/** @riviere-role published-language-schema */
export interface PlanningQuestion {
  readonly id: string
  readonly question: string
  readonly round: number
  readonly why?: string | undefined
  readonly documents?: readonly PlanningQuestionDocument[] | undefined
  readonly answer?: string | undefined
  readonly answeredAt?: string | undefined
}

/** @riviere-role published-language-data-structure */
export interface PlanningQuestionAnswer {
  readonly questionId: string
  readonly answer: string
}

/** @riviere-role published-language-schema */
export interface PlanningStageQuestions {
  readonly epicSlug: string
  readonly stage: PlanningStage
  readonly questions: readonly PlanningQuestion[]
  readonly updatedAt: string
}

function parseWithSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
):
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] } {
  const result = schema.safeParse(value)
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, issues: result.error.issues.map((issue) => issue.message) }
}

/** @riviere-role published-language-parser */
export function parsePlanningStageQuestions(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningStageQuestions }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(planningStageQuestionsSchema, value)
}

/** @riviere-role published-language-parser */
export function parsePlanningQuestion(
  value: unknown,
):
  | { readonly success: true; readonly data: PlanningQuestion }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(planningQuestionSchema, value)
}
