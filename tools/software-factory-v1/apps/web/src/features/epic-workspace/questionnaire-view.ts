import type {
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-state-hook */
export function resolveQuestionnaireView(input: {
  readonly questions: readonly PlanningStageQuestions[]
  readonly epicStage: string
  readonly selectedRailRow: PlanningStageRailRow | undefined
  readonly activeDocument: PlanningDocumentSnapshot | undefined
}): PlanningStageQuestions | undefined {
  const currentStageQuestions = input.questions.find(
    (questions) => questions.stage === input.epicStage,
  )
  if (currentStageQuestions === undefined) {
    return undefined
  }
  if (input.selectedRailRow?.stage !== input.epicStage) {
    return undefined
  }
  const hasUnansweredQuestion = currentStageQuestions.questions.some(
    (question) => question.answer === undefined,
  )
  if (input.activeDocument !== undefined && !hasUnansweredQuestion) {
    return undefined
  }
  return currentStageQuestions
}
