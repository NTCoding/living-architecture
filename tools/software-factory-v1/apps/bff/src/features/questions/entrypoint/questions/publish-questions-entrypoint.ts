import {
  PLANNING_STAGES,
  parsePlanningQuestion,
  type PlanningQuestion,
} from '@software-factory/planning-published-language'
import { QuestionRoundSizeError } from '@software-factory/planning-domain-model'
import type { PublishPlanningStageQuestions } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { z } from 'zod'
import { readRequiredParameter, readValidatedBody } from '../../../../infra/http/http-requests'
import { errorResponse, okResponse, readOnlyResponse } from '../../../../infra/http/http-responses'
import { questionFailureResponse } from './question-responses'

/** @riviere-role command-use-case-input */
export interface PublishStageQuestionsEntrypointInput {
  readonly publishPlanningStageQuestions: PublishPlanningStageQuestions
  readonly readOnly: boolean
}

const publishQuestionsBodySchema = z.object({
  questions: z.array(z.unknown()).min(1),
})

/** @riviere-role http-response-formatter */
export function parsePublishedQuestionsList(
  raw: readonly unknown[],
):
  | { readonly valid: true; readonly questions: readonly PlanningQuestion[] }
  | { readonly valid: false; readonly message: string } {
  const questions: PlanningQuestion[] = []
  for (const item of raw) {
    const parsed = parsePlanningQuestion(item)
    if (!parsed.success) {
      return { valid: false, message: parsed.issues.join('; ') }
    }
    questions.push(parsed.data)
  }
  return { valid: true, questions }
}

/** @riviere-role http-entrypoint */
export function createPublishStageQuestionsEntrypoint(
  input: PublishStageQuestionsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const stageParam = context.req.param('stage')
    const stage = PLANNING_STAGES.find((candidate) => candidate === stageParam)
    if (stage === undefined) {
      return errorResponse(context, 400, 'invalid-stage', 'Unknown planning stage.')
    }
    const body = await readValidatedBody(context, publishQuestionsBodySchema)
    if (!body.valid) {
      return body.response
    }
    const parsedQuestions = parsePublishedQuestionsList(body.value.questions)
    if (!parsedQuestions.valid) {
      return errorResponse(context, 400, 'invalid-question', parsedQuestions.message)
    }
    try {
      const result = await input.publishPlanningStageQuestions.execute({
        epicSlug: slug.value,
        stage,
        questions: parsedQuestions.questions,
      })
      return okResponse(context, result.stageQuestions)
    } catch (error) {
      if (error instanceof QuestionRoundSizeError) {
        return errorResponse(context, 400, 'invalid-round', error.message)
      }
      return questionFailureResponse(context, error)
    }
  }
}
