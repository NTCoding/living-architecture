import { describe, expect, it } from 'vitest'
import {
  EXECUTION_BOARD_COLUMNS,
  EXECUTION_RUN_STATUSES,
  InvalidRunIdError,
  RunId,
  parseExecutionRunSummary,
} from '../index'

describe('RunId', () => {
  it('trims whitespace around a valid identifier', () => {
    expect(RunId.parse(' run-409 ').toString()).toBe('run-409')
  })

  it('rejects a blank identifier with InvalidRunIdError', () => {
    expect(() => RunId.parse('   ')).toThrow(InvalidRunIdError)
  })
})

describe('ExecutionRunSummary', () => {
  it('exposes the five run statuses', () => {
    expect(EXECUTION_RUN_STATUSES).toHaveLength(5)
  })

  it('exposes the four board columns', () => {
    expect(EXECUTION_BOARD_COLUMNS).toHaveLength(4)
  })

  it('parses a valid ExecutionRunSummary payload', () => {
    const parsed = parseExecutionRunSummary({
      runId: 'run-409',
      issueNumber: 409,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Load named workflow',
      status: 'running',
      boardColumn: 'ai-review',
      totalDurationSeconds: 2622,
      hasAnomaly: true,
      steps: [],
      verdicts: [],
      updatedAt: '2026-11-28T11:30:00.000Z',
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects an ExecutionRunSummary with an empty runId', () => {
    expect(parseExecutionRunSummary({ runId: '' }).success).toBe(false)
  })
})
