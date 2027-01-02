import {
  PLANNING_STAGES,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import type { SendPlanningStageAnswers } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { z } from 'zod'
import { readRequiredParameter, readValidatedBody } from '../../../../infra/http/http-requests'
import { okResponse, readOnlyResponse } from '../../../../infra/http/http-responses'
import { questionFailureResponse } from './question-responses'

/** @riviere-role command-use-case-input */
export interface SendStageAnswersEntrypointInput {
  readonly sendPlanningStageAnswers: SendPlanningStageAnswers
  readonly readOnly: boolean
}

const answersBodySchema = z.object({
  stage: z.enum(PLANNING_STAGES),
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        answer: z.string().trim().min(1),
      }),
    )
    .min(1),
})

/** @riviere-role http-entrypoint */
export function createSendStageAnswersEntrypoint(
  input: SendStageAnswersEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const slug = readRequiredParameter(context, 'slug')
    if (!slug.found) {
      return slug.response
    }
    const body = await readValidatedBody(context, answersBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.sendPlanningStageAnswers.execute({
        epicSlug: slug.value,
        stage: body.value.stage,
        answers: body.value.answers,
      })
      const stageQuestions: PlanningStageQuestions = result.stageQuestions
      return okResponse(context, stageQuestions)
    } catch (error) {
      return questionFailureResponse(context, error)
    }
  }
}
