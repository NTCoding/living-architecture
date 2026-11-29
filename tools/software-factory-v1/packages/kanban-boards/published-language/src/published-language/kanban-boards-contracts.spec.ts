import { describe, expect, it } from 'vitest'
import {
  ALL_EPICS_COLUMNS,
  PLANNING_BOARD_GROUPINGS,
  PLANNING_GROUPED_COLUMNS,
  parseAllEpicsBoard,
  parseExecutionBoard,
  parsePlanningBoard,
  parseShippedArchive,
} from '../index'

describe('kanban-boards published-language', () => {
  it('exposes closed board column and grouping enumerations', () => {
    expect(ALL_EPICS_COLUMNS).toStrictEqual(['planning', 'backlog', 'in-progress'])
    expect(PLANNING_BOARD_GROUPINGS).toStrictEqual(['5-grouped', '10-stage'])
    expect(PLANNING_GROUPED_COLUMNS).toHaveLength(5)
  })
})

const ALL_EPICS_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  column: 'planning',
  stage: 'prd-approval',
  openThreadCount: 0,
  mergedTicketCount: 1,
  totalTicketCount: 2,
  activeRunCount: 0,
  hasAnomaly: false,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const PLANNING_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd-approval',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const RUN = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

describe('kanban-boards parsers', () => {
  it('parses an all epics board', () => {
    const board = {
      planning: [ALL_EPICS_CARD],
      backlog: [],
      inProgress: [],
    }

    expect(parseAllEpicsBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('reports the issues of an all epics board that does not match', () => {
    const parsed = parseAllEpicsBoard({ planning: [{ slug: '' }] })

    expect(parsed.success).toBe(false)
  })

  it('parses a planning board', () => {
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

  it('reports the issues of a planning board that does not match', () => {
    const parsed = parsePlanningBoard({ grouping: 'eleven' })

    expect(parsed.success).toBe(false)
  })

  it('parses an execution board with its runs', () => {
    const board = { columns: [{ column: 'implementing', label: 'Implementing', runs: [RUN] }] }

    expect(parseExecutionBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('reports the column and index of a run of the wrong shape', () => {
    const parsed = parseExecutionBoard({
      columns: [{ column: 'implementing', label: 'Implementing', runs: [{ runId: '' }] }],
    })

    expect(parsed).toStrictEqual({
      success: false,
      issues: ['columns.implementing.runs.0'],
    })
  })

  it('reports the issues of an execution board that does not match', () => {
    const parsed = parseExecutionBoard({ columns: [{ column: 'unknown', label: 'Unknown' }] })

    expect(parsed.success).toBe(false)
  })

  it('parses a shipped archive', () => {
    const archive = {
      epics: [
        {
          slug: 'epic-a',
          code: 'EP-01',
          title: 'Epic A',
          summary: 'Summary',
          mergedTicketCount: 2,
          totalTicketCount: 2,
          updatedAt: '2026-11-29T09:00:00.000Z',
        },
      ],
    }

    expect(parseShippedArchive(archive)).toStrictEqual({ success: true, data: archive })
  })

  it('reports the issues of a shipped archive that does not match', () => {
    const parsed = parseShippedArchive({ epics: [{ slug: 1 }] })

    expect(parsed.success).toBe(false)
  })
})
