import { describe, expect, it } from 'vitest'
import { ElapsedTime } from './elapsed-time'

describe('ElapsedTime', () => {
  it('measures the milliseconds between 2 timestamps', () => {
    const elapsed = ElapsedTime.fromTimestamps(
      '2026-10-26T19:01:00.000Z',
      '2026-10-26T19:01:00.250Z',
    )

    expect(elapsed.inMilliseconds()).toBe(250)
  })

  it.each([
    { endedAt: '2026-10-26T19:01:01.499Z', seconds: 1 },
    { endedAt: '2026-10-26T19:01:01.500Z', seconds: 2 },
  ])('rounds the time until $endedAt to $seconds seconds', ({ endedAt, seconds }) => {
    expect(ElapsedTime.fromTimestamps('2026-10-26T19:01:00.000Z', endedAt).inSeconds()).toBe(
      seconds,
    )
  })

  it('is zero when the end is before the start', () => {
    const elapsed = ElapsedTime.fromTimestamps(
      '2026-10-26T19:02:00.000Z',
      '2026-10-26T19:01:00.000Z',
    )

    expect(elapsed.inMilliseconds()).toBe(0)
  })

  it('is zero when a timestamp is not a date', () => {
    expect(
      ElapsedTime.fromTimestamps('not-a-timestamp', '2026-10-26T19:01:00.000Z').inMilliseconds(),
    ).toBe(0)
  })

  describe('fromPeriods', () => {
    const at = (minute: number): string => new Date(Date.UTC(2026, 9, 26, 19, minute)).toISOString()

    it.each([
      { periods: [], minutes: 0 },
      { periods: [[0, 2]], minutes: 2 },
      {
        periods: [
          [0, 2],
          [10, 13],
        ],
        minutes: 5,
      },
      {
        periods: [
          [0, 4],
          [0, 2],
          [3, 5],
        ],
        minutes: 5,
      },
    ])('counts $minutes minutes in the periods $periods', ({ periods, minutes }) => {
      const elapsed = ElapsedTime.fromPeriods(
        periods.map(([from = 0, to = 0]) => ({ startedAt: at(from), endedAt: at(to) })),
      )

      expect(elapsed.inSeconds()).toBe(minutes * 60)
    })
  })
})
