import { describe, expect, it } from 'vitest'
import { parseExecutionBoard } from '../index'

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
  it('parses an execution board with valid runs', () => {
    const board = { columns: [{ column: 'implementing', label: 'Implementing', runs: [RUN] }] }

    expect(parseExecutionBoard(board)).toStrictEqual({ success: true, data: board })
  })

  it('reports the failing column with item index when a run payload is invalid', () => {
    const parsed = parseExecutionBoard({
      columns: [{ column: 'implementing', label: 'Implementing', runs: [{ runId: '' }] }],
    })

    expect(parsed).toStrictEqual({
      success: false,
      issues: ['columns.implementing.runs.0'],
    })
  })

  it('rejects an execution board with an unknown column name', () => {
    const parsed = parseExecutionBoard({ columns: [{ column: 'unknown', label: 'Unknown' }] })

    expect(parsed.success).toBe(false)
  })
})
