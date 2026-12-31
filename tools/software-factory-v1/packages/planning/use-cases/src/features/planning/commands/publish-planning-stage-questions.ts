import type {
  AgentFirstAttempt,
  AgentRequestSnapshot,
  PlanningQuestion,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface PublishPlanningStageQuestionsInput {
  readonly epicSlug: string
  readonly stage: PlanningStage
  readonly questions: readonly PlanningQuestion[]
  readonly firstAttempt?: AgentFirstAttempt | undefined
  /** The request this change answers. The epic completes it in the same save. */
  readonly servedRequest?: AgentRequestSnapshot | undefined
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface PublishPlanningStageQuestionsResult {
  readonly stageQuestions: PlanningStageQuestions
  readonly requestCompleted: boolean
}

/** @riviere-role command-use-case */
export class PublishPlanningStageQuestions {
  constructor(private readonly epics: EpicRepository) {}

  async execute(
    input: PublishPlanningStageQuestionsInput,
  ): Promise<PublishPlanningStageQuestionsResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    const stageQuestions = epic.publishStageQuestions({
      stage: input.stage,
      questions: input.questions,
      firstAttempt: input.firstAttempt,
      nowIso,
    })
    const requestCompleted =
      input.servedRequest !== undefined && epic.completeAgentRequest(input.servedRequest)
    await this.epics.save(epic)
    return { stageQuestions, requestCompleted }
  }
}
