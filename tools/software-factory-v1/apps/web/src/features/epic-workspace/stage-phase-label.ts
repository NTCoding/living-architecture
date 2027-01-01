import {
  PLANNING_REQUEST_NAMES,
  PlanningStagePhaseReading,
  type PlanningPreparation,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { waitingForAgentLabel } from '../../runtime/absent-agent'

/** @riviere-role ui-state-hook */
export interface StageSignal {
  readonly label: string
  readonly tone: SignalTone
}

const AGENT_WORK: Readonly<Record<PlanningPreparation, string>> = {
  questionnaire: 'Agent writes questions',
  'first-draft': 'Agent writes the draft',
  'github-issues': 'Agent opens the tickets',
}

/** @riviere-role ui-state-hook */
export interface StageCircumstances {
  readonly agentIsAbsent: boolean
  /** The document or the tickets of the stage are there, whatever its state is. */
  readonly hasResult: boolean
}

/**
 * Whose turn it is in a stage, in a few words. The list of stages and the bar above the document
 * both read it here, so they never say different things about one stage.
 * @riviere-role ui-state-hook
 */
export function stageSignal(
  row: PlanningStageRailRow,
  { agentIsAbsent, hasResult }: StageCircumstances,
): StageSignal {
  const request = PlanningStagePhaseReading.fromPhase(row.phase).requestToPerson()
  if (request !== undefined) {
    return { label: PLANNING_REQUEST_NAMES[request], tone: 'amber' }
  }
  if (row.phase?.status === 'preparing') {
    const waiting = waitingForAgentLabel(agentIsAbsent)
    return waiting === undefined
      ? { label: AGENT_WORK[row.phase.preparation], tone: 'cobalt' }
      : { label: waiting, tone: 'amber' }
  }
  switch (row.state) {
    case 'complete':
      return { label: 'Approved', tone: 'teal' }
    case 'current':
      return { label: 'Finished', tone: 'teal' }
    case 'locked':
      return { label: hasResult ? 'Not approved yet' : 'Not started', tone: 'neutral' }
  }
}

/**
 * The stage that the bar above the document is about. There is no bar while the stage waits for an
 * agent that is absent, because a notice in the place of the document explains that already.
 * @riviere-role ui-state-hook
 */
export function rowForGateBar(
  row: PlanningStageRailRow | undefined,
  agentIsAbsent: boolean,
): PlanningStageRailRow | undefined {
  const waitsForAgent = row?.phase?.status === 'preparing' && row.phase.waitingOn === 'agent'
  return agentIsAbsent && waitsForAgent ? undefined : row
}
