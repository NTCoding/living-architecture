import { describe, expect, it } from 'vitest'
import { ALL_EPICS_COLUMNS, PLANNING_BOARD_GROUPINGS, PLANNING_GROUPED_COLUMNS } from '../index'

describe('kanban-boards published-language', () => {
  it('exposes closed board column and grouping enumerations', () => {
    expect(ALL_EPICS_COLUMNS).toStrictEqual(['planning', 'backlog', 'in-progress'])
    expect(PLANNING_BOARD_GROUPINGS).toStrictEqual(['5-grouped', '10-stage'])
    expect(PLANNING_GROUPED_COLUMNS).toHaveLength(5)
  })
})
