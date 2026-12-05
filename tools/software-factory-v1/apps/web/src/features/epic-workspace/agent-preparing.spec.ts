import type {
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { resolveAgentPreparing } from './agent-preparing'

function railRow(
  state: PlanningStageRailRow['state'],
  phase: PlanningStagePhase | undefined,
): PlanningStageRailRow {
  return {
    stage: 'architecture',
    ordinal: 4,
    label: 'Architecture',
    agentWork: 'Checks feasibility, names the ownership and boundaries, designs the components.',
    state,
    documentType: 'architecture',
    phase,
  }
}

const AGENT_PHASES: readonly PlanningStagePhase[] = [
  { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
  { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' },
]

const PHASES_WITHOUT_AGENT_WORK: readonly (PlanningStagePhase | undefined)[] = [
  { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
  { status: 'drafting' },
  undefined,
]

describe('resolveAgentPreparing', () => {
  it('finds the agent working in every preparing phase it waits on itself for', () => {
    expect(
      AGENT_PHASES.map((phase) => resolveAgentPreparing(railRow('current', phase))),
    ).toStrictEqual(AGENT_PHASES)
  })

  it('finds no agent work while it waits on you, while drafting, or with no phase', () => {
    expect(
      PHASES_WITHOUT_AGENT_WORK.map((phase) => resolveAgentPreparing(railRow('current', phase))),
    ).toStrictEqual([undefined, undefined, undefined])
  })

  it('finds no agent work on a stage that is not current, or with no selected row', () => {
    const rows: readonly PlanningStageRailRow[] = [
      railRow('complete', { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' }),
      railRow('locked', { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' }),
    ]

    expect(rows.map((row) => resolveAgentPreparing(row))).toStrictEqual([undefined, undefined])
    expect(resolveAgentPreparing(undefined)).toBeUndefined()
  })
})
