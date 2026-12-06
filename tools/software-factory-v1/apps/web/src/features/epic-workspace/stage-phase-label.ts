import type {
  PlanningPreparation,
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'

const PREPARING_PHASE_LABELS: Readonly<Record<PlanningPreparation, string>> = {
  questionnaire: 'PREPARING',
  'first-draft': 'DRAFTING',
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
 * The phase word names what the agent is doing on the one document the stage writes, so the strip,
 * the rail and the card all read it through here and cannot name different things for one stage.
 * A stage that writes no document has nothing being drafted, so it earns no word: the strip reads
 * as the stage alone and the rail row carries none, exactly as the last stage does. Asking the
 * stage rather than the phase keeps that true for every stage that writes no document, however
 * its gate is read.
 */
export function stagePhaseLabel(row: PlanningStageRailRow): string | undefined {
  if (row.phase === undefined || row.documentType === undefined) {
    return undefined
  }
  return agentPhaseLabel(row.phase)
}
