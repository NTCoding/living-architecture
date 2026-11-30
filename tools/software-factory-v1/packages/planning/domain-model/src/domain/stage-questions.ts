import type {
  PlanningQuestion,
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

  answer(input: {
    readonly questionId: string
    readonly answer: string
    readonly nowIso: string
  }): { readonly questions: StageQuestions; readonly question: PlanningQuestion } {
    const current = this.requireQuestion(input.questionId)
    const answered: PlanningQuestion = {
      ...current,
      answer: input.answer,
      answeredAt: input.nowIso,
    }
    return {
      questions: this.replaced(input.questionId, answered, input.nowIso),
      question: answered,
    }
  }

  clearAnswer(input: { readonly questionId: string; readonly nowIso: string }): {
    readonly questions: StageQuestions
    readonly question: PlanningQuestion
  } {
    const current = this.requireQuestion(input.questionId)
    const cleared: PlanningQuestion = {
      id: current.id,
      question: current.question,
      ...(current.why === undefined ? {} : { why: current.why }),
      ...(current.options === undefined ? {} : { options: current.options }),
    }
    return {
      questions: this.replaced(input.questionId, cleared, input.nowIso),
      question: cleared,
    }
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

  private requireQuestion(questionId: string): PlanningQuestion {
    const current = this.snapshot.questions.find((question) => question.id === questionId)
    if (current === undefined) {
      throw new PlanningQuestionNotFoundError(questionId)
    }
    return current
  }

  private replaced(questionId: string, next: PlanningQuestion, nowIso: string): StageQuestions {
    return new StageQuestions({
      ...this.snapshot,
      updatedAt: nowIso,
      questions: this.snapshot.questions.map((question) =>
        question.id === questionId ? next : question,
      ),
    })
  }
}
