import { describe, expect, it } from 'vitest'
import { parseRunTranscripts } from './run-transcripts'

describe('parseRunTranscripts', () => {
  it('returns the messages of a valid payload', () => {
    const payload = {
      runId: 'run-409',
      messages: [
        {
          agentId: 'code-review',
          role: 'assistant',
          content: 'No findings.',
          createdAt: '2026-11-28T11:30:00.000Z',
        },
      ],
    }

    expect(parseRunTranscripts(payload)).toStrictEqual({ success: true, data: payload })
  })

  it('rejects a payload with an empty run id', () => {
    expect(parseRunTranscripts({ runId: '' }).success).toBe(false)
  })
})
