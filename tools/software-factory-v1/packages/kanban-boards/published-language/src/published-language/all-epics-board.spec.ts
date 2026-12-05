import { describe, expect, it } from 'vitest'
import { ALL_EPICS_COLUMNS, parseAllEpicsBoard } from '../index'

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
  hasAnomaly: false,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

describe('AllEpicsBoard', () => {
  it('exposes the three active-board columns', () => {
    expect(ALL_EPICS_COLUMNS).toStrictEqual(['planning', 'backlog', 'in-progress'])
  })

  it('parses a valid AllEpicsBoard payload', () => {
    const board = {
      planning: [ALL_EPICS_CARD],
      backlog: [],
      inProgress: [],
    }

    expect(parseAllEpicsBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('rejects an invalid AllEpicsBoard payload with formatted issues', () => {
    const parsed = parseAllEpicsBoard({ planning: [{ slug: '' }] })

    expect(parsed.success).toBe(false)
  })
})
