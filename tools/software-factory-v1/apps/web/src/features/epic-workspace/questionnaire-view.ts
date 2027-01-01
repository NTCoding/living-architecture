import {
  PlanningQuestionRounds,
  type PlanningQuestionRound,
  type PlanningStage,
  type PlanningStageQuestions,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { counted } from '../../design-system/primitives'

/** @riviere-role ui-state-hook */
export interface QuestionnaireView {
  readonly stage: PlanningStage
  readonly stageLabel: string
  readonly currentRound: PlanningQuestionRound
  readonly needsAnotherRound: boolean
}

/**
 * Why the agent asks again. The status above the questions already explains the first ones.
 * @riviere-role ui-state-hook
 */
export function questionnaireNote(input: {
  readonly questionCount: number
  readonly needsAnotherRound: boolean
}): string | undefined {
  return input.needsAnotherRound
    ? `Your answers led to ${counted(input.questionCount, 'more question')}.`
    : undefined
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
  const currentRound = rounds.beingAsked()
  if (currentRound === undefined) {
    return undefined
  }
  return {
    stage: stageQuestions.stage,
    stageLabel: row.label,
    currentRound,
    needsAnotherRound: rounds.needsAnotherRound(),
  }
}
