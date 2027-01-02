import {
  PlanningQuestionRounds,
  type PlanningQuestionRound,
  type PlanningStage,
  type PlanningStageQuestions,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-state-hook */
export interface QuestionnaireView {
  readonly stage: PlanningStage
  readonly stageLabel: string
  readonly currentRound: PlanningQuestionRound | undefined
  readonly needsAnotherRound: boolean
}

const ANSWER_COUNT_WORDS = [
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
] as const

function moreAnswersSentence(questionCount: number): string {
  const countWord = ANSWER_COUNT_WORDS[questionCount - 1] ?? String(questionCount)
  const answers = questionCount === 1 ? 'answer' : 'answers'
  return `${countWord} more ${answers} and I can write the draft.`
}

/**
 * @riviere-role ui-state-hook
 * The line under the title says what the round is for. The round a stage opens on is a count of what
 * is left to answer; a round the stage asked because it still owed one is the agent saying, in its
 * own voice, how many more answers it needs before it writes the draft.
 */
export function questionnaireHeadline(input: {
  readonly round: PlanningQuestionRound
  readonly answeredCount: number
  readonly needsAnotherRound: boolean
}): string {
  if (input.needsAnotherRound) {
    return moreAnswersSentence(input.round.questions.length)
  }
  const questionCount = input.round.questions.length
  const noun = questionCount === 1 ? 'question' : 'questions'
  return `${String(questionCount)} ${noun} · ${String(input.answeredCount)} answered`
}

/** @riviere-role ui-state-hook */
export function resolveQuestionnaireView(input: {
  readonly questions: readonly PlanningStageQuestions[]
  readonly selectedRailRow: PlanningStageRailRow | undefined
}): QuestionnaireView | undefined {
  const row = input.selectedRailRow
  const phase = row?.phase
  if (row === undefined || phase === undefined) {
    return undefined
  }
  if (phase.status !== 'preparing' || phase.preparation !== 'questionnaire') {
    return undefined
  }
  if (phase.waitingOn !== 'you') {
    return undefined
  }
  const stageQuestions = input.questions.find((questions) => questions.stage === row.stage)
  if (stageQuestions === undefined) {
    return undefined
  }
  const rounds = PlanningQuestionRounds.fromStageQuestions(stageQuestions)
  return {
    stage: stageQuestions.stage,
    stageLabel: row.label,
    currentRound: rounds.beingAsked(),
    needsAnotherRound: rounds.needsAnotherRound(),
  }
}
