import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { startedRun } from './__fixtures__/started-run'
import { formatDuration, stepBarsOf } from './timeline-scale'

const SETUP: StepTiming = {
  step: 'setup',
  label: 'Setup',
  durationSeconds: 60,
  isAnomaly: false,
  status: 'completed',
}
const AI_REVIEW: StepTiming = {
  step: 'ai-review',
  label: 'AI review',
  durationSeconds: 180,
  isAnomaly: false,
  status: 'running',
}

describe('formatDuration', () => {
  it.each([
    [0, '0s'],
    [45.4, '45s'],
    [60, '1m 0s'],
    [2622, '43m 42s'],
    [7_380, '2h 3m'],
  ])('writes %d seconds as %s', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text)
  })
})

describe('stepBarsOf', () => {
  it('starts each bar where the step before it ends', () => {
    const bars = stepBarsOf(startedRun({ steps: [SETUP, AI_REVIEW] }))

    expect(
      bars.map(({ startPercent, widthPercent }) => ({ startPercent, widthPercent })),
    ).toStrictEqual([
      { startPercent: 0, widthPercent: 25 },
      { startPercent: 25, widthPercent: 75 },
    ])
  })

  it('draws no width while no step has taken any time', () => {
    const [bar] = stepBarsOf(
      startedRun({ steps: [{ ...SETUP, durationSeconds: 0, status: 'pending' }] }),
    )

    expect(bar?.widthPercent).toBe(0)
  })

  it.each([
    { status: 'completed', tone: 'teal', note: undefined },
    { status: 'running', tone: 'cobalt', note: 'Working' },
    { status: 'suspended', tone: 'amber', note: 'Waiting for you' },
    { status: 'anomaly', tone: 'amber', note: 'Slow' },
    { status: 'failed', tone: 'crimson', note: 'Failed' },
    { status: 'pending', tone: 'neutral', note: 'Not started' },
  ] as const)('marks a $status step with $tone and "$note"', ({ status, tone, note }) => {
    const [bar] = stepBarsOf(startedRun({ steps: [{ ...SETUP, status }] }))

    expect(bar).toMatchObject({ tone, note })
  })

  it.each(['running', 'anomaly', 'completed'] as const)(
    'says that the $0 review of the person waits for them once the pull request is ready',
    (status) => {
      const [bar] = stepBarsOf(
        startedRun({
          steps: [{ ...SETUP, step: 'human-review', status }],
          boardColumn: 'human-review',
        }),
      )

      expect(bar).toMatchObject({ tone: 'amber', note: 'Waiting for you' })
    },
  )

  it('shows the review of the person as done once the work on the ticket ended', () => {
    const [bar] = stepBarsOf(
      startedRun({
        steps: [{ ...SETUP, step: 'human-review', status: 'completed' }],
        status: 'completed',
        boardColumn: 'human-review',
        issueClosed: true,
      }),
    )

    expect(bar).toMatchObject({ tone: 'teal', note: undefined })
  })
})
