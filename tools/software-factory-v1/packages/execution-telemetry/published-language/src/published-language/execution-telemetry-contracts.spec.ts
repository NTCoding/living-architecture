import { describe, expect, it } from 'vitest'
import {
  EXECUTION_BOARD_COLUMNS,
  EXECUTION_RUN_STATUSES,
  InvalidRunIdError,
  RunId,
  parseExecutionRunSummary,
  parseRunSpansAndTokens,
  parseRunToolCalls,
  parseRunTranscripts,
} from '../index'

describe('execution-telemetry published-language', () => {
  it('validates RunId values and enumerations', () => {
    const id = RunId.parse(' run-409 ')

    expect(id.toString()).toBe('run-409')
    expect(EXECUTION_RUN_STATUSES).toHaveLength(5)
    expect(EXECUTION_BOARD_COLUMNS).toHaveLength(4)
    expect(() => RunId.parse('   ')).toThrow(InvalidRunIdError)
  })

  it('parses valid telemetry contracts', () => {
    const summary = parseExecutionRunSummary({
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
    const spans = parseRunSpansAndTokens({ runId: 'run-409', totalTokens: 56000, spans: [] })
    const calls = parseRunToolCalls({ runId: 'run-409', totalCalls: 47, calls: [] })
    const transcripts = parseRunTranscripts({ runId: 'run-409', messages: [] })

    expect(summary.success).toBe(true)
    expect(spans.success).toBe(true)
    expect(calls.success).toBe(true)
    expect(transcripts.success).toBe(true)
  })

  it('rejects malformed telemetry contracts', () => {
    expect(parseExecutionRunSummary({ runId: '' }).success).toBe(false)
    expect(parseRunSpansAndTokens({ runId: '' }).success).toBe(false)
    expect(parseRunToolCalls({ runId: '' }).success).toBe(false)
    expect(parseRunTranscripts({ runId: '' }).success).toBe(false)
  })
})
