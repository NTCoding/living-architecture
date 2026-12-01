import {
  PLANNING_STAGES,
  type DocumentStatus,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { buildPlanningStageRail, planningStagesProducingDocument } from '../index'

function stateOf(stage: PlanningStage, current: PlanningStage, status?: DocumentStatus): string {
  const rail = buildPlanningStageRail({
    stage: current,
    documentStatuses: status === undefined ? {} : { [documentOf(stage)]: status },
    unansweredQuestionCount: 0,
  })
  const row = rail.find((candidate) => candidate.stage === stage)
  if (row === undefined) {
    throw new RangeError(`Missing rail row for ${stage}`)
  }
  return row.state
}

function documentOf(
  stage: PlanningStage,
):
  | 'problem-definition'
  | 'solution-exploration'
  | 'prd'
  | 'architecture'
  | 'dogfooding'
  | 'delivery' {
  if (stage === 'problem-definition') return 'problem-definition'
  if (stage === 'solution-exploration') return 'solution-exploration'
  if (stage === 'prd-drafting' || stage === 'prd-approval') return 'prd'
  if (stage === 'architecture-drafting' || stage === 'architecture-approval') return 'architecture'
  if (stage === 'dogfooding') return 'dogfooding'
  return 'delivery'
}

function waitingOf(
  current: PlanningStage,
  status?: DocumentStatus,
): ReturnType<typeof buildPlanningStageRail>[number]['waiting'] {
  const rail = buildPlanningStageRail({
    stage: current,
    documentStatuses: status === undefined ? {} : { [documentOf(current)]: status },
    unansweredQuestionCount: 0,
  })
  const row = rail.find((candidate) => candidate.stage === current)
  if (row === undefined) {
    throw new RangeError(`Missing rail row for ${current}`)
  }
  return row.waiting
}

describe('planning stage rail', () => {
  it('builds one row per stage in workflow order', () => {
    const rail = buildPlanningStageRail({
      stage: 'problem-definition',
      documentStatuses: {},
      unansweredQuestionCount: 0,
    })

    expect(rail.map((row) => row.stage)).toStrictEqual([...PLANNING_STAGES])
    expect(rail.map((row) => row.ordinal)).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('marks every earlier stage complete and every later stage locked', () => {
    expect(stateOf('problem-definition', 'prd-approval')).toBe('complete')
    expect(stateOf('prd-drafting', 'prd-approval')).toBe('complete')
    expect(stateOf('prd-approval', 'prd-approval')).toBe('current')
    expect(stateOf('architecture-drafting', 'prd-approval')).toBe('locked')
  })

  it('keeps the last stage current and nothing locked when planning is complete', () => {
    const rail = buildPlanningStageRail({
      stage: 'planning-complete',
      documentStatuses: {},
      unansweredQuestionCount: 0,
    })

    expect(rail.filter((row) => row.state === 'locked')).toHaveLength(0)
    expect(rail[9]?.state).toBe('current')
  })

  it('waits for an answer while a conversational artefact is still a draft', () => {
    expect(waitingOf('problem-definition', 'draft')).toStrictEqual({
      status: 'answers',
      documentType: 'problem-definition',
    })
    expect(waitingOf('architecture-drafting', 'draft')).toStrictEqual({
      status: 'answers',
      documentType: 'architecture',
    })
  })

  it('waits for your review when a conversational artefact is in review', () => {
    expect(waitingOf('prd-drafting', 'in-review')).toStrictEqual({
      status: 'review',
      documentType: 'prd',
    })
    expect(waitingOf('dogfooding', 'in-review')).toStrictEqual({
      status: 'review',
      documentType: 'dogfooding',
    })
  })

  it('waits for your approval at an approval stage', () => {
    expect(waitingOf('prd-approval', 'in-review')).toStrictEqual({
      status: 'approval',
      documentType: 'prd',
    })
    expect(waitingOf('architecture-approval', 'draft')).toStrictEqual({
      status: 'approval',
      documentType: 'architecture',
    })
  })

  it('says the artefact is missing when its file has not been written', () => {
    expect(waitingOf('prd-approval')).toStrictEqual({
      status: 'artefact-missing',
      documentType: 'prd',
    })
  })

  it('waits for nothing once the current artefact is approved', () => {
    expect(waitingOf('prd-approval', 'approved')).toStrictEqual({ status: 'nothing' })
    expect(waitingOf('delivery-planning', 'approved')).toStrictEqual({ status: 'nothing' })
  })

  it('waits for nothing at stages that produce no document', () => {
    expect(waitingOf('task-creation')).toStrictEqual({ status: 'nothing' })
    expect(waitingOf('planning-complete')).toStrictEqual({ status: 'nothing' })
  })

  it('carries the gate and the return targets of each stage', () => {
    const rail = buildPlanningStageRail({
      stage: 'planning-complete',
      documentStatuses: {},
      unansweredQuestionCount: 0,
    })

    expect(rail[3]?.humanGate).toBe('approval')
    expect(rail[3]?.returnsTo).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd-drafting',
    ])
    expect(rail[8]?.humanGate).toBe('none')
    expect(rail[9]?.documentType).toBeUndefined()
  })

  it('waits for answers while a question of the stage has no answer', () => {
    const rail = buildPlanningStageRail({
      stage: 'problem-definition',
      documentStatuses: { 'problem-definition': 'approved' },
      unansweredQuestionCount: 2,
    })

    const row = rail.find((candidate) => candidate.stage === 'problem-definition')
    expect(row?.waiting).toStrictEqual({ status: 'answers', documentType: 'problem-definition' })
  })

  it('names the stages whose artefact a document is, in workflow order', () => {
    expect(planningStagesProducingDocument('prd')).toStrictEqual(['prd-drafting', 'prd-approval'])
    expect(planningStagesProducingDocument('architecture')).toStrictEqual([
      'architecture-drafting',
      'architecture-approval',
    ])
    expect(planningStagesProducingDocument('dogfooding')).toStrictEqual(['dogfooding'])
    expect(planningStagesProducingDocument('delivery')).toStrictEqual(['delivery-planning'])
  })
})
