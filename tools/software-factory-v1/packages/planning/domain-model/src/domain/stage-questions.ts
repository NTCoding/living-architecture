import type {
  PlanningQuestion,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { PlanningQuestionNotFoundError } from './planning-errors'

/** @riviere-role value-object */
export class StageQuestions {
  declare private readonly brand: 'StageQuestions'

  private constructor(readonly snapshot: PlanningStageQuestions) {}

  static fromSnapshot(snapshot: PlanningStageQuestions): StageQuestions {
    return new StageQuestions(snapshot)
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
