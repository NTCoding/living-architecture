import { describe, expect, it } from 'vitest'
import { ALL_EPICS_COLUMNS, parseAllEpicsBoard } from './all-epics-board'

const ALL_EPICS_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  column: 'planning',
  stage: 'prd',
  openThreadCount: 0,
  mergedTicketCount: 1,
  totalTicketCount: 2,
  activeRunCount: 0,
  needsAttention: false,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

describe('ALL_EPICS_COLUMNS', () => {
  it('lists the 3 columns in board order', () => {
    expect(ALL_EPICS_COLUMNS).toStrictEqual(['planning', 'backlog', 'in-progress'])
  })
})

describe('parseAllEpicsBoard', () => {
  it('returns the cards of a valid board', () => {
    const board = {
      planning: [ALL_EPICS_CARD],
      backlog: [],
      inProgress: [],
    }

    expect(parseAllEpicsBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('rejects a board with a card without a slug', () => {
    const parsed = parseAllEpicsBoard({ planning: [{ slug: '' }] })

    expect(parsed.success).toBe(false)
  })

  it('keeps the reason why there is no connection to GitHub', () => {
    const board = {
      planning: [],
      backlog: [],
      inProgress: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }

    expect(parseAllEpicsBoard(board)).toStrictEqual({ success: true, data: board })
  })
})
