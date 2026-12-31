import { describe, expect, it } from 'vitest'
import {
  PLANNING_BOARD_GROUPINGS,
  PLANNING_GROUPED_COLUMNS,
  parsePlanningBoard,
} from './planning-board'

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

describe('PLANNING_BOARD_GROUPINGS', () => {
  it('lists the 2 groupings', () => {
    expect(PLANNING_BOARD_GROUPINGS).toStrictEqual(['5-grouped', 'stage-by-stage'])
  })
})

describe('PLANNING_GROUPED_COLUMNS', () => {
  it('lists the 5 columns in board order', () => {
    expect(PLANNING_GROUPED_COLUMNS).toStrictEqual([
      'discovery',
      'prd',
      'architecture',
      'delivery',
      'tasks',
    ])
  })
})

describe('parsePlanningBoard', () => {
  it('returns the columns of a valid board', () => {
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

  it('rejects a board with an unknown grouping', () => {
    const parsed = parsePlanningBoard({ grouping: 'eleven' })

    expect(parsed.success).toBe(false)
  })
})
