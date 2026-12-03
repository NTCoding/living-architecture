import {
  PlanningQuestionRounds,
  type AnsweredPlanningQuestionRound,
  type PlanningQuestionRound,
  type PlanningStage,
  type PlanningStageQuestions,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-state-hook */
export interface QuestionnaireView {
  readonly stage: PlanningStage
  readonly stageLabel: string
  readonly sentRounds: readonly AnsweredPlanningQuestionRound[]
  readonly currentRound: PlanningQuestionRound | undefined
  readonly needsAnotherRound: boolean
}

/**
 * @riviere-role ui-state-hook
 * The line under the title says what the round is for. A first round is a count of what is left to
 * answer; a round the stage asked because it still owed one is the agent saying how many more
 * answers it needs before it can write the draft, which is the reason it asked again at all.
 */
export function questionnaireHeadline(input: {
  readonly round: PlanningQuestionRound
  readonly answeredCount: number
  readonly needsAnotherRound: boolean
}): string {
  if (input.needsAnotherRound) {
    return `Round ${String(input.round.ordinal)} · the agent needs ${String(input.round.questions.length)} more answers before it writes the draft`
  }
  return `${String(input.round.questions.length)} questions · ${String(input.answeredCount)} answered · answer them in any order`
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
    sentRounds: rounds.answered(),
    currentRound: rounds.beingAsked(),
    needsAnotherRound: rounds.needsAnotherRound(),
  }
}
