import type {
  AnswerPlanningQuestion,
  ClearPlanningQuestionAnswer,
} from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { z } from 'zod'
import {
  okResponse,
  readOnlyResponse,
  readValidatedBody,
} from '../../../../infra/http/http-responses'
import { questionFailureResponse, readQuestionParameters } from './question-responses'

/** @riviere-role command-use-case-input */
export interface QuestionsEntrypointInput {
  readonly answerPlanningQuestion: AnswerPlanningQuestion
  readonly clearPlanningQuestionAnswer: ClearPlanningQuestionAnswer
  readonly readOnly: boolean
}

const answerBodySchema = z.object({
  answer: z.string().trim().min(1),
})

/** @riviere-role http-entrypoint */
export function createQuestionAnswerEntrypoint(
  input: QuestionsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const parameters = readQuestionParameters(context)
    if (!parameters.found) {
      return parameters.response
    }
    const body = await readValidatedBody(context, answerBodySchema)
    if (!body.valid) {
      return body.response
    }
    try {
      const result = await input.answerPlanningQuestion.execute({
        epicSlug: parameters.slug,
        questionId: parameters.questionId,
        answer: body.value.answer,
      })
      return okResponse(context, result.question)
    } catch (error) {
      return questionFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createQuestionClearEntrypoint(
  input: QuestionsEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    if (input.readOnly) {
      return readOnlyResponse(context)
    }
    const parameters = readQuestionParameters(context)
    if (!parameters.found) {
      return parameters.response
    }
    try {
      const result = await input.clearPlanningQuestionAnswer.execute({
        epicSlug: parameters.slug,
        questionId: parameters.questionId,
      })
      return okResponse(context, result.question)
    } catch (error) {
      return questionFailureResponse(context, error)
    }
  }
}
