import type { PlanningQuestion } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface ClearPlanningQuestionAnswerInput {
  readonly epicSlug: string
  readonly questionId: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface ClearPlanningQuestionAnswerResult {
  readonly question: PlanningQuestion
}

/** @riviere-role command-use-case */
export class ClearPlanningQuestionAnswer {
  constructor(private readonly epics: EpicRepository) {}

  async execute(
    input: ClearPlanningQuestionAnswerInput,
  ): Promise<ClearPlanningQuestionAnswerResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const question = epic.clearQuestionAnswer({
      questionId: input.questionId,
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    await this.epics.save(epic)
    return { question }
  }
}
