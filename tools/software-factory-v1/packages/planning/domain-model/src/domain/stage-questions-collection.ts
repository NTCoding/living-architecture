import type {
  AgentFirstAttempt,
  PlanningQuestion,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { StageQuestions } from './stage-questions'

/** @riviere-role domain-error */
export class PlanningStageQuestionsNotFoundError extends Error {
  constructor(slug: string, stage: string) {
    super(`Planning questions for stage '${stage}' of epic '${slug}' were not found.`)
    this.name = 'PlanningStageQuestionsNotFoundError'
  }
}

/**
 * @riviere-role value-object
 * The questions of every stage of one epic, with at most one set of questions for each stage.
 */
export class StageQuestionsCollection {
  declare private readonly brand: 'StageQuestionsCollection'

  private constructor(
    private readonly epicSlug: string,
    private readonly questions: readonly StageQuestions[],
  ) {}

  static fromSnapshots(
    epicSlug: string,
    snapshots: readonly PlanningStageQuestions[],
  ): StageQuestionsCollection {
    return new StageQuestionsCollection(
      epicSlug,
      snapshots.map((snapshot) => StageQuestions.fromSnapshot(snapshot)),
    )
  }

  publish(input: {
    readonly stage: PlanningStage
    readonly questions: readonly PlanningQuestion[]
    readonly firstAttempt?: AgentFirstAttempt | undefined
    readonly nowIso: string
  }): StageQuestionsCollection {
    return this.withStage(
      StageQuestions.parsePublishedRound({
        ...input,
        epicSlug: this.epicSlug,
        alreadyAsked: this.questions.find((candidate) => candidate.stage === input.stage),
      }),
    )
  }

  sendAnswers(input: {
    readonly stage: PlanningStage
    readonly answers: readonly PlanningQuestionAnswer[]
    readonly nowIso: string
  }): StageQuestionsCollection {
    return this.withStage(
      this.forStage(input.stage).sendAnswers({ answers: input.answers, nowIso: input.nowIso }),
    )
  }

  forStage(stage: PlanningStage): StageQuestions {
    const found = this.questions.find((candidate) => candidate.stage === stage)
    if (found === undefined) {
      throw new PlanningStageQuestionsNotFoundError(this.epicSlug, stage)
    }
    return found
  }

  withoutStages(stages: readonly PlanningStage[]): StageQuestionsCollection {
    return new StageQuestionsCollection(
      this.epicSlug,
      this.questions.filter((candidate) => !stages.includes(candidate.stage)),
    )
  }

  toSnapshots(): readonly PlanningStageQuestions[] {
    return this.questions.map((questions) => questions.toSnapshot())
  }

  private withStage(updated: StageQuestions): StageQuestionsCollection {
    const alreadyAsked = this.questions.some((candidate) => candidate.stage === updated.stage)
    return new StageQuestionsCollection(
      this.epicSlug,
      alreadyAsked
        ? this.questions.map((candidate) =>
            candidate.stage === updated.stage ? updated : candidate,
          )
        : [...this.questions, updated],
    )
  }
}
