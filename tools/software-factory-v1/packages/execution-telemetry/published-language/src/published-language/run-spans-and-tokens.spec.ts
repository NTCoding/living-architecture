import { describe, expect, it } from 'vitest'
import { parseRunSpansAndTokens } from './run-spans-and-tokens'

describe('parseRunSpansAndTokens', () => {
  it('returns the spans of a valid payload', () => {
    const payload = {
      runId: 'run-409',
      totalTokens: 56000,
      spans: [
        {
          spanId: 'agent:planner',
          name: 'planner',
          durationSeconds: 120,
          tokensUsed: 56000,
          detail: '1 agent run',
        },
      ],
    }

    expect(parseRunSpansAndTokens(payload)).toStrictEqual({ success: true, data: payload })
  })

  it('rejects a payload with an empty run id', () => {
    expect(parseRunSpansAndTokens({ runId: '' }).success).toBe(false)
  })
})
