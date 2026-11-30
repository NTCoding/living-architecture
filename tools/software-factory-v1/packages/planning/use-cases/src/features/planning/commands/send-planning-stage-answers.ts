import type {
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface SendPlanningStageAnswersInput {
  readonly epicSlug: string
  readonly stage: PlanningStage
  readonly answers: readonly PlanningQuestionAnswer[]
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface SendPlanningStageAnswersResult {
  readonly stageQuestions: PlanningStageQuestions
}

/** @riviere-role command-use-case */
export class SendPlanningStageAnswers {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: SendPlanningStageAnswersInput): Promise<SendPlanningStageAnswersResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const stageQuestions = epic.sendStageAnswers({
      stage: input.stage,
      answers: input.answers,
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    epic.requestAgentWork({ job: 'answers-sent', stage: input.stage })
    await this.epics.save(epic)
    return { stageQuestions }
  }
}
