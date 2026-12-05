import { describe, expect, it } from 'vitest'
import { parseRunSpansAndTokens, parseRunToolCalls, parseRunTranscripts } from '../index'

describe('parseRunSpansAndTokens', () => {
  it('parses a valid span-token summary payload', () => {
    expect(
      parseRunSpansAndTokens({ runId: 'run-409', totalTokens: 56000, spans: [] }).success,
    ).toBe(true)
  })

  it('rejects a payload with an empty runId', () => {
    expect(parseRunSpansAndTokens({ runId: '' }).success).toBe(false)
  })
})

describe('parseRunToolCalls', () => {
  it('parses valid tool call totals', () => {
    expect(parseRunToolCalls({ runId: 'run-409', totalCalls: 47, calls: [] }).success).toBe(true)
  })

  it('rejects a payload with an empty runId', () => {
    expect(parseRunToolCalls({ runId: '' }).success).toBe(false)
  })
})

describe('parseRunTranscripts', () => {
  it('parses valid transcript collections', () => {
    expect(parseRunTranscripts({ runId: 'run-409', messages: [] }).success).toBe(true)
  })

  it('rejects a payload with an empty runId', () => {
    expect(parseRunTranscripts({ runId: '' }).success).toBe(false)
  })
})
