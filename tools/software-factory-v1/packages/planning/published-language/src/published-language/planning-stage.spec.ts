import { describe, expect, it } from 'vitest'
import { PLANNING_STAGES, parsePlanningStageRailRow } from '../index'

describe('PLANNING_STAGES', () => {
  it('lists the eight ordered planning stages from problem-definition to planning-complete', () => {
    expect(PLANNING_STAGES).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery-planning',
      'task-creation',
      'planning-complete',
    ])
  })
})

describe('parsePlanningStageRailRow', () => {
  it('parses a drafting row with its stage document type', () => {
    const row = parsePlanningStageRailRow({
      stage: 'prd',
      ordinal: 3,
      label: 'PRD',
      agentWork: 'Writes the PRD from the two approved artefacts.',
      state: 'current',
      documentType: 'prd',
      phase: { status: 'drafting' },
    })

    expect(row.success && row.data.ordinal).toBe(3)
    expect(row.success && row.data.phase?.status).toBe('drafting')
  })

  it('rejects a stage rail row with an unknown stage state', () => {
    const rejected = parsePlanningStageRailRow({
      stage: 'prd',
      ordinal: 3,
      label: 'PRD',
      agentWork: 'Writes the PRD from the two approved artefacts.',
      state: 'almost-done',
      documentType: 'prd',
      phase: { status: 'drafting' },
    })

    expect(rejected.success).toBe(false)
  })

  it('parses a questionnaire preparing phase waiting on the human', () => {
    const parsed = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
    })

    expect(parsed.success).toBe(true)
  })

  it('parses a questionnaire preparing phase waiting on the agent', () => {
    const parsed = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' },
    })

    expect(parsed.success).toBe(true)
  })

  it('parses a first-draft preparing phase waiting on the agent', () => {
    const parsed = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects a first-draft preparing phase waiting on the human', () => {
    const parsed = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'you' },
    })

    expect(parsed.success).toBe(false)
  })

  it('parses a stage rail row that produces no document', () => {
    const row = parsePlanningStageRailRow({
      stage: 'planning-complete',
      ordinal: 8,
      label: 'Planning complete',
      agentWork: 'Nothing.',
      state: 'current',
    })

    expect(row.success).toBe(true)
    expect(row.success && row.data.documentType).toBeUndefined()
    expect(row.success && row.data.phase).toBeUndefined()
  })
})
