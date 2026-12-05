import { z } from 'zod'
import { PLANNING_STAGES, type PlanningStage } from './planning-stage'

const planningQuestionOptionSchema = z.object({
  label: z.string().min(1),
  detail: z.string().optional(),
})

const agentFirstAttemptSchema = z.object({
  title: z.string().min(1),
  lines: z.array(z.string().min(1)).min(1),
})

const planningQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  round: z.number().int().positive(),
  why: z.string().optional(),
  options: z.array(planningQuestionOptionSchema).optional(),
  answer: z.string().min(1).optional(),
  answeredAt: z.string().min(1).optional(),
})

const planningStageQuestionsSchema = z.object({
  epicSlug: z.string().min(1),
  stage: z.enum(PLANNING_STAGES),
  questions: z.array(planningQuestionSchema),
  firstAttempt: agentFirstAttemptSchema.optional(),
  updatedAt: z.string().min(1),
})

/** @riviere-role published-language-schema */
export interface PlanningQuestionOption {
  readonly label: string
  readonly detail?: string | undefined
}

/** @riviere-role published-language-schema */
export interface PlanningQuestion {
  readonly id: string
  readonly question: string
  readonly round: number
  readonly why?: string | undefined
  readonly options?: readonly PlanningQuestionOption[] | undefined
  readonly answer?: string | undefined
  readonly answeredAt?: string | undefined
}

/** @riviere-role published-language-data-structure */
export interface PlanningQuestionAnswer {
  readonly questionId: string
  readonly answer: string
}

/** @riviere-role published-language-schema */
export interface AgentFirstAttempt {
  readonly title: string
  readonly lines: readonly string[]
}

/** @riviere-role published-language-schema */
export interface PlanningStageQuestions {
  readonly epicSlug: string
  readonly stage: PlanningStage
  readonly questions: readonly PlanningQuestion[]
  readonly firstAttempt?: AgentFirstAttempt | undefined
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
