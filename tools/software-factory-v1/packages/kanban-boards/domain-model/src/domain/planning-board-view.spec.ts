import { PLANNING_STAGES, type EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { PlanningBoardView } from './planning-board-view'

const EPIC: EpicSummary = {
  slug: 'factory-ux',
  code: 'EP-15',
  title: 'Factory UX',
  summary: 'Workspace.',
  stage: 'prd',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

const EPIC_IN_EACH_STAGE: readonly EpicSummary[] = PLANNING_STAGES.map((stage) => ({
  ...EPIC,
  slug: stage,
  stage,
}))

describe('PlanningBoardView', () => {
  it('groups the epics of 7 planning stages into 5 columns', () => {
    const { columns } = PlanningBoardView.fromEpics(EPIC_IN_EACH_STAGE, '5-grouped').toSnapshot()

    expect(
      columns.map((column) => [column.label, ...column.cards.map((card) => card.slug)]),
    ).toStrictEqual([
      ['Discovery', 'problem-definition', 'solution-exploration'],
      ['PRD', 'prd'],
      ['Architecture', 'architecture'],
      ['Delivery', 'dogfooding', 'delivery-planning'],
      ['Tickets', 'task-creation'],
    ])
  })

  it('has 1 column for each stage with work in the stage-by-stage grouping', () => {
    const { columns } = PlanningBoardView.fromEpics(
      EPIC_IN_EACH_STAGE,
      'stage-by-stage',
    ).toSnapshot()

    expect(
      columns.map((column) => [column.label, ...column.cards.map((card) => card.slug)]),
    ).toStrictEqual([
      ['1. Problem definition', 'problem-definition'],
      ['2. Solution exploration', 'solution-exploration'],
      ['3. PRD', 'prd'],
      ['4. Architecture', 'architecture'],
      ['5. Dogfooding', 'dogfooding'],
      ['6. Delivery planning', 'delivery-planning'],
      ['7. Ticket creation', 'task-creation'],
    ])
  })

  it('leaves out a shipped epic', () => {
    const { columns } = PlanningBoardView.fromEpics(
      [{ ...EPIC, archiveState: 'shipped' }],
      '5-grouped',
    ).toSnapshot()

    expect(columns.flatMap((column) => column.cards)).toStrictEqual([])
  })
})
