import type {
  AgentFirstAttempt,
  PlanningQuestion,
  PlanningStageQuestions,
} from './planning-questions'

/** @riviere-role published-language-data-structure */
export interface AnsweredPlanningQuestion extends PlanningQuestion {
  readonly answer: string
  readonly answeredAt: string
}

/**
 * @riviere-role published-language-data-structure
 * One round is what the agent asked together, named by the round its questions carry. A round holds
 * an answer only once every question in it has been answered.
 */
export interface PlanningQuestionRound {
  readonly ordinal: number
  readonly questions: readonly PlanningQuestion[]
  readonly answeredAt: string | undefined
  readonly firstAttempt: AgentFirstAttempt | undefined
}

/** @riviere-role published-language-data-structure */
export interface AnsweredPlanningQuestionRound {
  readonly ordinal: number
  readonly questions: readonly AnsweredPlanningQuestion[]
  readonly answeredAt: string
}

function isAnswered(question: PlanningQuestion): question is AnsweredPlanningQuestion {
  return question.answer !== undefined && question.answeredAt !== undefined
}

function askedRounds(questions: readonly PlanningQuestion[]): readonly number[] {
  return [...new Set(questions.map((question) => question.round))].sort(
    (first, second) => first - second,
  )
}

function answeredAtOf(questions: readonly PlanningQuestion[]): string | undefined {
  const answered = questions.filter(isAnswered)
  return answered.length === questions.length ? answered[0]?.answeredAt : undefined
}

/**
 * @riviere-role value-object
 * The rounds of one stage's questions, grouped by the round each question was asked in. The agent
 * names the round it is asking, so a stage that opens on its first four questions is read as
 * round 1 however long its answers take to arrive.
 */
export class PlanningQuestionRounds {
  declare private readonly brand: 'PlanningQuestionRounds'

  private constructor(private readonly rounds: readonly PlanningQuestionRound[]) {}

  static fromStageQuestions(stageQuestions: PlanningStageQuestions): PlanningQuestionRounds {
    const openingOrdinal = askedRounds(stageQuestions.questions)[0]
    return new PlanningQuestionRounds(
      askedRounds(stageQuestions.questions).map((ordinal) => {
        const questions = stageQuestions.questions.filter((question) => question.round === ordinal)
        return {
          ordinal,
          questions,
          answeredAt: answeredAtOf(questions),
          firstAttempt: ordinal === openingOrdinal ? stageQuestions.firstAttempt : undefined,
        }
      }),
    )
  }

  answered(): readonly AnsweredPlanningQuestionRound[] {
    return this.rounds.flatMap((round) => {
      if (round.answeredAt === undefined) {
        return []
      }
      return [
        {
          ordinal: round.ordinal,
          answeredAt: round.answeredAt,
          questions: round.questions.filter(isAnswered),
        },
      ]
    })
  }

  answeredQuestions(): readonly AnsweredPlanningQuestion[] {
    return this.rounds.flatMap((round) => round.questions.filter(isAnswered))
  }

  beingAsked(): PlanningQuestionRound | undefined {
    const last = this.rounds.at(-1)
    return last === undefined || last.answeredAt !== undefined ? undefined : last
  }

  /**
   * A stage still needs another round while the last round it sent is the round it opened on: the
   * follow-up round is due, or is being asked now. Once a round after the opening one is sent, the
   * agent has nothing left to ask and its next work is the draft.
   */
  needsAnotherRound(): boolean {
    const openingRound = this.rounds[0]
    const lastSent = this.answered().at(-1)
    return openingRound !== undefined && lastSent?.ordinal === openingRound.ordinal
  }
}
