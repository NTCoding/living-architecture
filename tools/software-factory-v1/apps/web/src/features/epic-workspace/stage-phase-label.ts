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
 * The one word for the work the agent is doing in an agent phase. A stage asking questions is
 * preparing whatever the agent's work is; a stage with nothing left to ask is drafting, because
 * the draft is all the agent has left to do.
 */
export function agentPhaseLabel(phase: PlanningStagePhase): string {
  if (phase.status === 'drafting') {
    return 'DRAFTING'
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
  return agentPhaseLabel(row.phase)
}
