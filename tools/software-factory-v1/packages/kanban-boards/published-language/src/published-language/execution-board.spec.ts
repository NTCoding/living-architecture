import { describe, expect, it } from 'vitest'
import { parseExecutionBoard } from './execution-board'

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

describe('parseExecutionBoard', () => {
  it('returns the runs of a valid board', () => {
    const board = { columns: [{ column: 'implementing', label: 'Implementing', runs: [RUN] }] }

    expect(parseExecutionBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('reports the position of an invalid run in its column', () => {
    const parsed = parseExecutionBoard({
      columns: [{ column: 'implementing', label: 'Implementing', runs: [{ runId: '' }] }],
    })

    expect(parsed).toStrictEqual({
      success: false,
      issues: ['columns.implementing.runs.0'],
    })
  })

  it('rejects a board with an unknown column', () => {
    const parsed = parseExecutionBoard({ columns: [{ column: 'unknown', label: 'Unknown' }] })

    expect(parsed.success).toBe(false)
  })
})
