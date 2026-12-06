import type { PlanningStageRailRow } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { agentPhaseLabel, stagePhaseLabel } from './stage-phase-label'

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

const TASK_CREATION_ROW = railRow({
  stage: 'task-creation',
  ordinal: 7,
  label: 'Task creation',
  documentType: undefined,
})

const PLANNING_COMPLETE_ROW = railRow({
  stage: 'planning-complete',
  ordinal: 8,
  label: 'Planning complete',
  documentType: undefined,
  phase: undefined,
})

describe('stagePhaseLabel', () => {
  it('names the phase the current stage is in', () => {
    expect(stagePhaseLabel(railRow({ phase: { status: 'drafting' } }))).toBe('DRAFTING')
    expect(
      stagePhaseLabel(
        railRow({
          phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
        }),
      ),
    ).toBe('PREPARING')
  })

  it('gives a stage that writes no document no word, even while its gate waits on you', () => {
    expect(stagePhaseLabel({ ...TASK_CREATION_ROW, phase: { status: 'drafting' } })).toBeUndefined()
  })

  it('gives the last stage no word either, because it writes no document', () => {
    expect(stagePhaseLabel(PLANNING_COMPLETE_ROW)).toBeUndefined()
  })

  it('gives a stage with no phase no word', () => {
    expect(stagePhaseLabel(railRow({ phase: undefined }))).toBeUndefined()
  })
})

describe('agentPhaseLabel', () => {
  it('names a stage asking you questions as preparing', () => {
    expect(
      agentPhaseLabel({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' }),
    ).toBe('PREPARING')
  })

  it('names a stage reading your answers to ask again as preparing too', () => {
    expect(
      agentPhaseLabel({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' }),
    ).toBe('PREPARING')
  })

  it('names a stage with nothing left to ask as drafting, because the draft is the work left', () => {
    expect(
      agentPhaseLabel({ status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' }),
    ).toBe('DRAFTING')
  })

  it('names a stage whose draft exists as drafting', () => {
    expect(agentPhaseLabel({ status: 'drafting' })).toBe('DRAFTING')
  })
})
