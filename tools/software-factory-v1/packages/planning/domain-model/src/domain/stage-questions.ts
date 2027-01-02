import type {
  PlanningQuestion,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'

/** @riviere-role domain-error */
export class PlanningQuestionNotFoundError extends Error {
  constructor(questionId: string) {
    super(`Planning question '${questionId}' was not found.`)
    this.name = 'PlanningQuestionNotFoundError'
  }
}

/** @riviere-role domain-error */
export class QuestionRoundSizeError extends Error {
  constructor(
    readonly stage: string,
    readonly round: number,
    readonly expectedCount: number,
    readonly actualCount: number,
  ) {
    super(
      `A stage opens on ${String(expectedCount)} questions, and round ${String(round)} of '${stage}' holds ${String(actualCount)}.`,
    )
    this.name = 'QuestionRoundSizeError'
  }
}

const OPENING_ROUND_QUESTION_COUNT = 4

function earliestRoundOf(questions: readonly PlanningQuestion[]): number {
  return Math.min(...questions.map((question) => question.round))
}

/** @riviere-role value-object */
export class StageQuestions {
  declare private readonly brand: 'StageQuestions'

  private constructor(readonly snapshot: PlanningStageQuestions) {}

  static fromSnapshot(snapshot: PlanningStageQuestions): StageQuestions {
    return new StageQuestions(snapshot)
  }

  /**
   * The questions a stage publishes. The interview opens on the four questions the agent writes
   * before it has read an answer, so a round of any other size is refused here rather than asked of
   * the person: a stage that opens on three questions has no way to tell the agent afterwards that
   * one was never asked. A later round is left to the answers it follows up on. The rounds that were
   * asked before it stay, so the agent only publishes the questions of its new round.
   *
   * The agent writes a round from the answers it read a while ago. An answer the person sent since
   * then is kept, so publishing a round never takes an answer back.
   */
  static parsePublishedRound(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
    readonly questions: readonly PlanningQuestion[]
    readonly alreadyAsked?: StageQuestions | undefined
    readonly nowIso: string
  }): StageQuestions {
    const firstPublishedRound = earliestRoundOf(input.questions)
    const questions = [
      ...(input.alreadyAsked?.askedBefore(firstPublishedRound) ?? []),
      ...input.questions.map(
        (question) => input.alreadyAsked?.answeredVersionOf(question) ?? question,
      ),
    ]
    const openingRound = earliestRoundOf(questions)
    const openingQuestions = questions.filter((question) => question.round === openingRound)
    if (openingQuestions.length !== OPENING_ROUND_QUESTION_COUNT) {
      throw new QuestionRoundSizeError(
        input.stage,
        openingRound,
        OPENING_ROUND_QUESTION_COUNT,
        openingQuestions.length,
      )
    }
    return new StageQuestions({
      epicSlug: input.epicSlug,
      stage: input.stage,
      updatedAt: input.nowIso,
      questions,
    })
  }

  sendAnswers(input: {
    readonly answers: readonly PlanningQuestionAnswer[]
    readonly nowIso: string
  }): StageQuestions {
    const answered = input.answers.map((answer) => this.answeredQuestion(answer, input.nowIso))
    const answeredById = new Map(
      answered.map((question): readonly [string, PlanningQuestion] => [question.id, question]),
    )
    return new StageQuestions({
      ...this.snapshot,
      updatedAt: input.nowIso,
      questions: this.snapshot.questions.map(
        (question) => answeredById.get(question.id) ?? question,
      ),
    })
  }

  unansweredCount(): number {
    return this.snapshot.questions.filter((question) => question.answer === undefined).length
  }

  get stage(): PlanningStage {
    return this.snapshot.stage
  }

  toSnapshot(): PlanningStageQuestions {
    return this.snapshot
  }

  private askedBefore(round: number): readonly PlanningQuestion[] {
    return this.snapshot.questions.filter((question) => question.round < round)
  }

  private answeredVersionOf(question: PlanningQuestion): PlanningQuestion | undefined {
    return this.snapshot.questions.find(
      (candidate) => candidate.id === question.id && candidate.answer !== undefined,
    )
  }

  private answeredQuestion(answer: PlanningQuestionAnswer, nowIso: string): PlanningQuestion {
    const current = this.snapshot.questions.find((question) => question.id === answer.questionId)
    if (current === undefined) {
      throw new PlanningQuestionNotFoundError(answer.questionId)
    }
    return {
      ...current,
      answer: answer.answer,
      answeredAt: nowIso,
    }
  }
}
