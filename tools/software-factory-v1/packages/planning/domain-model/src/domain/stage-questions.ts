import type {
  PlanningQuestion,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { PlanningQuestionNotFoundError, QuestionRoundSizeError } from './planning-errors'

const OPENING_ROUND_QUESTION_COUNT = 4

function openingRoundOf(questions: readonly PlanningQuestion[]): number {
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
   * one was never asked. A later round is left to the answers it follows up on.
   */
  static parsePublishedRound(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
    readonly questions: readonly PlanningQuestion[]
    readonly nowIso: string
  }): StageQuestions {
    const openingRound = openingRoundOf(input.questions)
    const openingQuestions = input.questions.filter((question) => question.round === openingRound)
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
      questions: [...input.questions],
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
