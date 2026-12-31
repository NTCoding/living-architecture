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
  it('returns DRAFTING for a stage that is drafting', () => {
    expect(stagePhaseLabel(railRow({ phase: { status: 'drafting' } }))).toBe('DRAFTING')
  })

  it('returns PREPARING for a stage that waits for the answers of the reader', () => {
    expect(
      stagePhaseLabel(
        railRow({
          phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
        }),
      ),
    ).toBe('PREPARING')
  })

  it('returns undefined for a drafting stage that writes no document', () => {
    expect(stagePhaseLabel({ ...TASK_CREATION_ROW, phase: { status: 'drafting' } })).toBeUndefined()
  })

  it('returns undefined for the last stage', () => {
    expect(stagePhaseLabel(PLANNING_COMPLETE_ROW)).toBeUndefined()
  })

  it('returns undefined for a stage without a phase', () => {
    expect(stagePhaseLabel(railRow({ phase: undefined }))).toBeUndefined()
  })
})

describe('agentPhaseLabel', () => {
  it('returns PREPARING while the questionnaire waits for the reader', () => {
    expect(
      agentPhaseLabel({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' }),
    ).toBe('PREPARING')
  })

  it('returns PREPARING while the agent prepares the questionnaire', () => {
    expect(
      agentPhaseLabel({ status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' }),
    ).toBe('PREPARING')
  })

  it('returns DRAFTING while the agent prepares the first draft', () => {
    expect(
      agentPhaseLabel({ status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' }),
    ).toBe('DRAFTING')
  })

  it('returns DRAFTING once the draft is written', () => {
    expect(agentPhaseLabel({ status: 'drafting' })).toBe('DRAFTING')
  })
})
