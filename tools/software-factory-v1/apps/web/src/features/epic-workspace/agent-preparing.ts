import type {
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-state-hook */
export type AgentPreparingPhase = Extract<PlanningStagePhase, { status: 'preparing' }>

/** @riviere-role ui-state-hook */
export type AgentQuestionnairePhase = Extract<AgentPreparingPhase, { preparation: 'questionnaire' }>

function isAgentPreparing(phase: PlanningStagePhase): phase is AgentPreparingPhase {
  return phase.status === 'preparing' && phase.waitingOn === 'agent'
}

/**
 * @riviere-role ui-state-hook
 * Only a preparing phase the agent is working on means the agent is drafting. A drafting phase,
 * a questionnaire waiting on you, and a stage that is complete or locked leave no agent work
 * running, so nothing may claim one.
 */
export function resolveAgentPreparing(
  row: PlanningStageRailRow | undefined,
): AgentPreparingPhase | undefined {
  if (row?.state !== 'current' || row.phase === undefined) {
    return undefined
  }
  return isAgentPreparing(row.phase) ? row.phase : undefined
}
