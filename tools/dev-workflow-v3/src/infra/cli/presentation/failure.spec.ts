import { describe, expect, it } from 'vitest'
import { formatFailure } from './failure'

describe('formatFailure', () => {
  it('puts the reason on one line', () => {
    expect(
      formatFailure('gh rejected the push.\n\n  Full log: /logs/gh.log\n', null),
    ).toStrictEqual({
      text: null,
      exitCode: 1,
      error: 'gh rejected the push. Full log: /logs/gh.log',
    })
  })

  it('keeps what the person can do next', () => {
    expect(formatFailure('gh rejected the push.', 'Start again.').text).toBe('Start again.')
  })
})
