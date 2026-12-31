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

const AGENT_WRITES_FIRST_DRAFT: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'first-draft',
  waitingOn: 'agent',
}

const AGENT_PREPARES_QUESTIONS: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'agent',
}

const READER_ANSWERS_QUESTIONS: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'you',
}

describe('resolveAgentPreparing', () => {
  it('returns the phase while the agent writes the first draft', () => {
    expect(resolveAgentPreparing(railRow('current', AGENT_WRITES_FIRST_DRAFT))).toStrictEqual(
      AGENT_WRITES_FIRST_DRAFT,
    )
  })

  it('returns the phase while the agent prepares the questions', () => {
    expect(resolveAgentPreparing(railRow('current', AGENT_PREPARES_QUESTIONS))).toStrictEqual(
      AGENT_PREPARES_QUESTIONS,
    )
  })

  it('returns undefined while the questions wait for the reader', () => {
    expect(resolveAgentPreparing(railRow('current', READER_ANSWERS_QUESTIONS))).toBeUndefined()
  })

  it('returns undefined once the draft is written', () => {
    expect(resolveAgentPreparing(railRow('current', { status: 'drafting' }))).toBeUndefined()
  })

  it('returns undefined for a stage that has no phase', () => {
    expect(resolveAgentPreparing(railRow('current', undefined))).toBeUndefined()
  })

  it.each(['complete', 'locked'] as const)('returns undefined for a %s stage', (state) => {
    expect(resolveAgentPreparing(railRow(state, AGENT_WRITES_FIRST_DRAFT))).toBeUndefined()
  })

  it('returns undefined when no stage is selected', () => {
    expect(resolveAgentPreparing(undefined)).toBeUndefined()
  })
})
