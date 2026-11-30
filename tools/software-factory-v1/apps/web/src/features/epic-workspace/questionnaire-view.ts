import type {
  PlanningDocumentSnapshot,
  PlanningQuestion,
  PlanningStage,
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-state-hook */
export interface SentQuestionnaireRound {
  readonly ordinal: number
  readonly answers: readonly PlanningQuestion[]
}

/** @riviere-role ui-state-hook */
export interface CurrentQuestionnaireRound {
  readonly ordinal: number
  readonly questions: readonly PlanningQuestion[]
}

/** @riviere-role ui-state-hook */
export interface QuestionnaireView {
  readonly stage: PlanningStage
  readonly stageLabel: string
  readonly sentRounds: readonly SentQuestionnaireRound[]
  readonly currentRound: CurrentQuestionnaireRound | undefined
}

interface QuestionRoundDraft {
  readonly answeredAt: string | undefined
  readonly questions: readonly PlanningQuestion[]
}

function appendToRound(
  rounds: readonly QuestionRoundDraft[],
  question: PlanningQuestion,
): readonly QuestionRoundDraft[] {
  const previous = rounds[rounds.length - 1]
  if (previous === undefined || previous.answeredAt !== question.answeredAt) {
    return [...rounds, { answeredAt: question.answeredAt, questions: [question] }]
  }
  return [
    ...rounds.slice(0, -1),
    { answeredAt: previous.answeredAt, questions: [...previous.questions, question] },
  ]
}

function roundsOfQuestions(questions: readonly PlanningQuestion[]): readonly QuestionRoundDraft[] {
  return questions.reduce<readonly QuestionRoundDraft[]>(appendToRound, [])
}

function sentRounds(rounds: readonly QuestionRoundDraft[]): readonly SentQuestionnaireRound[] {
  return rounds
    .filter((round) => round.answeredAt !== undefined)
    .map((round, index) => ({ ordinal: index + 1, answers: round.questions }))
}

function currentRound(
  rounds: readonly QuestionRoundDraft[],
  sentRoundCount: number,
): CurrentQuestionnaireRound | undefined {
  const last = rounds[rounds.length - 1]
  if (last === undefined || last.answeredAt !== undefined) {
    return undefined
  }
  return { ordinal: sentRoundCount + 1, questions: last.questions }
}

/** @riviere-role ui-state-hook */
export function resolveQuestionnaireView(input: {
  readonly questions: readonly PlanningStageQuestions[]
  readonly epicStage: string
  readonly selectedRailRow: PlanningStageRailRow | undefined
  readonly activeDocument: PlanningDocumentSnapshot | undefined
}): QuestionnaireView | undefined {
  const stageQuestions = input.questions.find((questions) => questions.stage === input.epicStage)
  if (stageQuestions === undefined) {
    return undefined
  }
  const selectedRailRow = input.selectedRailRow
  if (selectedRailRow === undefined) {
    return undefined
  }
  if (selectedRailRow.stage !== input.epicStage) {
    return undefined
  }
  const hasUnansweredQuestion = stageQuestions.questions.some(
    (question) => question.answer === undefined,
  )
  if (input.activeDocument !== undefined && !hasUnansweredQuestion) {
    return undefined
  }
  const rounds = roundsOfQuestions(stageQuestions.questions)
  const answeredRounds = sentRounds(rounds)
  return {
    stage: stageQuestions.stage,
    stageLabel: selectedRailRow.label,
    sentRounds: answeredRounds,
    currentRound: currentRound(rounds, answeredRounds.length),
  }
}
