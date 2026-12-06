import { describe, expect, it } from 'vitest'
import { PLANNING_BOARD_GROUPINGS, PLANNING_GROUPED_COLUMNS, parsePlanningBoard } from '../index'

const PLANNING_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

describe('PlanningBoard', () => {
  it('exposes the two planning board grouping modes', () => {
    expect(PLANNING_BOARD_GROUPINGS).toStrictEqual(['5-grouped', 'stage-by-stage'])
  })

  it('exposes the five grouped planning board columns', () => {
    expect(PLANNING_GROUPED_COLUMNS).toHaveLength(5)
  })

  it('parses a valid PlanningBoard payload', () => {
    const board = {
      grouping: '5-grouped',
      columns: [
        {
          id: 'discovery',
          label: 'Discovery',
          stages: ['problem-definition'],
          cards: [PLANNING_CARD],
        },
      ],
    }

    expect(parsePlanningBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('rejects a PlanningBoard with an unknown grouping mode', () => {
    const parsed = parsePlanningBoard({ grouping: 'eleven' })

    expect(parsed.success).toBe(false)
  })
})
