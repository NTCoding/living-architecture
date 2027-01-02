import { describe, expect, it } from 'vitest'
import { parseExecutionBoard } from './execution-board'

const RUN = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

describe('parseExecutionBoard', () => {
  it('returns the runs of a valid board', () => {
    const board = {
      ticketsToBuild: [
        {
          issueNumber: 502,
          title: 'Add AI enrichment',
          issueUrl: 'https://github.com/o/r/issues/502',
          epicSlug: 'phase-13',
          epicCode: 'EP-13',
          epicTitle: 'Phase 13',
          readiness: 'blocked',
          blockedBy: [{ issueNumber: 501, title: 'Add AI extraction' }, { title: 'Add a log' }],
          takenBy: [],
          recommended: false,
        },
      ],
      columns: [{ column: 'implementing', label: 'Implementing', runs: [RUN] }],
    }

    expect(parseExecutionBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('reports the position of an invalid run in its column', () => {
    const parsed = parseExecutionBoard({
      ticketsToBuild: [],
      columns: [{ column: 'implementing', label: 'Implementing', runs: [{ runId: '' }] }],
    })

    expect(parsed).toStrictEqual({
      success: false,
      issues: ['columns.implementing.runs.0'],
    })
  })

  it('rejects a board with an unknown column', () => {
    const parsed = parseExecutionBoard({
      ticketsToBuild: [],
      columns: [{ column: 'unknown', label: 'Unknown', runs: [] }],
    })

    expect(parsed.success).toBe(false)
  })

  it('keeps the reason why there is no connection to GitHub', () => {
    const board = {
      ticketsToBuild: [],
      columns: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }

    expect(parseExecutionBoard(board)).toStrictEqual({ success: true, data: board })
  })
})
