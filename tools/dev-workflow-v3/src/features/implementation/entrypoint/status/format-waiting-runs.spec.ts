import { describe, expect, it } from 'vitest'
import { formatWaitingRuns } from './format-waiting-runs'

const run = {
  runId: 'issue-600-2',
  number: 600,
  status: 'suspended',
  startedAt: '2026-10-18T10:00:00.000Z',
  waitsFor: 'plan',
} as const

describe('formatWaitingRuns', () => {
  it('confirms that nothing waits', () => {
    expect(formatWaitingRuns({ runs: [] }).text).toBe('No run needs your reply.')
  })

  it('shows how to reply to a run', () => {
    expect(formatWaitingRuns({ runs: [run] }).text).toBe(
      [
        'issue-600-2 needs your approval of the plan. It started at 2026-10-18T10:00:00.000Z.',
        '  See it and reply:  pnpm factory chat 600',
      ].join('\n'),
    )
  })

  it.each([
    ['responses', 'needs your approval of the responses to the review.'],
    ['question', 'needs your decision about what an agent raised.'],
    ['stopped', 'waits because an agent stopped before its work was done.'],
  ] as const)('explains a wait for %s', (waitsFor, explanation) => {
    expect(formatWaitingRuns({ runs: [{ ...run, waitsFor }] }).text).toContain(explanation)
  })

  it('shows how to continue a run whose process is gone', () => {
    expect(formatWaitingRuns({ runs: [{ ...run, status: 'stopped', waitsFor: null }] }).text).toBe(
      [
        'issue-600-2 stopped before it finished, because its process is gone. It started at 2026-10-18T10:00:00.000Z.',
        '  Continue it:  pnpm factory resume 600',
      ].join('\n'),
    )
  })

  it('admits that it cannot continue a run of an older version', () => {
    expect(formatWaitingRuns({ runs: [{ ...run, waitsFor: null }] }).text).toBe(
      "issue-600-2 waits for something that this version of the factory can't continue. It started at 2026-10-18T10:00:00.000Z.",
    )
  })
})
