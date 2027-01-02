import type {
  PlanningPreparation,
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'

const PREPARING_PHASE_LABELS: Readonly<Record<PlanningPreparation, string>> = {
  questionnaire: 'PREPARING',
  'first-draft': 'DRAFTING',
  'github-issues': 'PREPARING',
}

/**
 * @riviere-role ui-state-hook
 * The one word for what happens in a phase, chosen so that the person sees whose turn it is.
 * QUESTIONS and REVIEW wait for the person. PREPARING and DRAFTING are the agent's own work.
 */
export function phaseLabel(phase: PlanningStagePhase): string {
  if (phase.status === 'drafting') {
    return 'REVIEW'
  }
  if (phase.waitingOn === 'you') {
    return 'QUESTIONS'
  }
  return PREPARING_PHASE_LABELS[phase.preparation]
}

/**
 * @riviere-role ui-state-hook
 * The strip, the rail and the card all read the phase word through here, so they cannot name
 * different things for one stage. A stage that writes no document has a word only while the agent
 * prepares something else for it, because it never has a draft.
 */
export function stagePhaseLabel(row: PlanningStageRailRow): string | undefined {
  if (row.phase === undefined) {
    return undefined
  }
  if (row.documentType === undefined && row.phase.status === 'drafting') {
    return undefined
  }
  return phaseLabel(row.phase)
}
