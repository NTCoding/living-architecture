import type { PlanningQuestion } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface AnswerPlanningQuestionInput {
  readonly epicSlug: string
  readonly questionId: string
  readonly answer: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface AnswerPlanningQuestionResult {
  readonly question: PlanningQuestion
}

/** @riviere-role command-use-case */
export class AnswerPlanningQuestion {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: AnswerPlanningQuestionInput): Promise<AnswerPlanningQuestionResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const question = epic.answerQuestion({
      questionId: input.questionId,
      answer: input.answer,
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    await this.epics.save(epic)
    return { question }
  }
}
