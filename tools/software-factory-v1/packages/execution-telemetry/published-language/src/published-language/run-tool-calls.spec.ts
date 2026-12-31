import { describe, expect, it } from 'vitest'
import { parseRunToolCalls } from './run-tool-calls'

describe('parseRunToolCalls', () => {
  it('returns the tool calls of a valid payload', () => {
    const payload = {
      runId: 'run-409',
      totalCalls: 47,
      calls: [{ index: 1, toolName: 'read_file', durationMs: 250 }],
    }

    expect(parseRunToolCalls(payload)).toStrictEqual({ success: true, data: payload })
  })

  it('rejects a payload with an empty run id', () => {
    expect(parseRunToolCalls({ runId: '' }).success).toBe(false)
  })
})
