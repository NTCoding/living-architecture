import type {
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { rowForGateBar, stageSignal } from './stage-phase-label'

function railRow(overrides: Partial<PlanningStageRailRow>): PlanningStageRailRow {
  return {
    stage: 'architecture',
    ordinal: 4,
    label: 'Architecture',
    agentWork: 'Work.',
    state: 'current',
    documentType: 'architecture',
    ...overrides,
  }
}

const AGENT_IS_THERE = { agentIsAbsent: false, hasResult: false }
const WAITS_FOR_ANSWERS: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'you',
}
const AGENT_WRITES_DRAFT: PlanningStagePhase = {
  status: 'preparing',
  preparation: 'first-draft',
  waitingOn: 'agent',
}

describe('stageSignal', () => {
  it.each([
    { phase: WAITS_FOR_ANSWERS, label: 'Questions for you' },
    { phase: { status: 'drafting' } as const, label: 'Ready for your review' },
  ])('returns $label in amber, because it is the turn of the person', ({ phase, label }) => {
    expect(stageSignal(railRow({ phase }), AGENT_IS_THERE)).toStrictEqual({ label, tone: 'amber' })
  })

  it.each([
    { preparation: 'questionnaire', label: 'Agent writes questions' },
    { preparation: 'first-draft', label: 'Agent writes the draft' },
    { preparation: 'github-issues', label: 'Agent opens the tickets' },
  ] as const)('returns $label while the agent works on it', ({ preparation, label }) => {
    const row = railRow({ phase: { status: 'preparing', preparation, waitingOn: 'agent' } })

    expect(stageSignal(row, AGENT_IS_THERE)).toStrictEqual({ label, tone: 'cobalt' })
  })

  it('returns Waiting for an agent when the agent has the next move and is absent', () => {
    expect(
      stageSignal(railRow({ phase: AGENT_WRITES_DRAFT }), {
        agentIsAbsent: true,
        hasResult: false,
      }),
    ).toStrictEqual({ label: 'Waiting for an agent', tone: 'amber' })
  })

  it('returns Approved for a complete stage', () => {
    expect(stageSignal(railRow({ state: 'complete' }), AGENT_IS_THERE)).toStrictEqual({
      label: 'Approved',
      tone: 'teal',
    })
  })

  it('returns Finished for the last stage once the epic is in it', () => {
    const row = railRow({ stage: 'planning-complete', label: 'Planning complete' })

    expect(stageSignal(row, AGENT_IS_THERE)).toStrictEqual({ label: 'Finished', tone: 'teal' })
  })

  it.each([
    { hasResult: false, label: 'Not started' },
    { hasResult: true, label: 'Not approved yet' },
  ])('returns $label for a locked stage when hasResult is $hasResult', ({ hasResult, label }) => {
    expect(
      stageSignal(railRow({ state: 'locked' }), { agentIsAbsent: false, hasResult }),
    ).toStrictEqual({ label, tone: 'neutral' })
  })
})

describe('rowForGateBar', () => {
  it('returns undefined while the stage waits for an absent agent', () => {
    expect(rowForGateBar(railRow({ phase: AGENT_WRITES_DRAFT }), true)).toBeUndefined()
  })

  it.each([
    { moment: 'the agent is there', phase: AGENT_WRITES_DRAFT, agentIsAbsent: false },
    { moment: 'the stage waits for the person', phase: WAITS_FOR_ANSWERS, agentIsAbsent: true },
  ])('returns the stage when $moment', ({ phase, agentIsAbsent }) => {
    const row = railRow({ phase })

    expect(rowForGateBar(row, agentIsAbsent)).toBe(row)
  })

  it('returns undefined when no stage is selected', () => {
    expect(rowForGateBar(undefined, false)).toBeUndefined()
  })
})
