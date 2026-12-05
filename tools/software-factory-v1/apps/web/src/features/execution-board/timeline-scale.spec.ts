import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { buildGanttSegments, buildTimeScaleTicks, formatDuration } from './timeline-scale'

class MissingSegmentError extends Error {
  constructor(stepName: string) {
    super(`Expected a gantt segment for step '${stepName}'`)
    this.name = 'MissingSegmentError'
  }
}

function buildStep(overrides: StepTiming): StepTiming {
  return overrides
}

function mustSegment(
  segments: ReturnType<typeof buildGanttSegments>,
  stepName: StepTiming['step'],
): ReturnType<typeof buildGanttSegments>[number] {
  const segment = segments.find((candidate) => candidate.step.step === stepName)
  if (segment === undefined) {
    throw new MissingSegmentError(stepName)
  }
  return segment
}

describe('formatDuration', () => {
  it('writes seconds alone when duration is under a minute', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(45)).toBe('45s')
  })

  it('writes minutes alongside zero-padded seconds when duration reaches one minute', () => {
    expect(formatDuration(2622)).toBe('43m 42s')
    expect(formatDuration(60)).toBe('1m 00s')
  })
})

describe('buildTimeScaleTicks', () => {
  it('builds minute ticks spanning from zero to total duration', () => {
    expect(buildTimeScaleTicks(2622)).toStrictEqual(['00m', '10m', '20m', '30m', '40m', '44m'])
  })

  it('keeps short runs in seconds', () => {
    expect(buildTimeScaleTicks(120)).toStrictEqual(['00s', '30s', '60s', '90s', '120s'])
  })

  it('does not repeat the total when the total lands on a tick', () => {
    expect(buildTimeScaleTicks(600)).toStrictEqual(['00m', '02m', '04m', '06m', '08m', '10m'])
    expect(buildTimeScaleTicks(3600)).toStrictEqual([
      '00m',
      '10m',
      '20m',
      '30m',
      '40m',
      '50m',
      '60m',
    ])
  })

  it('falls back to one tick when the run has no duration yet', () => {
    expect(buildTimeScaleTicks(0)).toStrictEqual(['00m'])
  })
})

describe('buildGanttSegments', () => {
  it('grows each bar in proportion to its duration', () => {
    const segments = buildGanttSegments([
      buildStep({
        step: 'setup',
        label: 'Setup',
        durationSeconds: 60,
        isAnomaly: false,
        status: 'completed',
      }),
      buildStep({
        step: 'ai-review',
        label: 'AI Review',
        durationSeconds: 1800,
        isAnomaly: true,
        status: 'anomaly',
      }),
    ])

    expect(mustSegment(segments, 'setup').growFactor).toBeCloseTo(3.23, 2)
    expect(mustSegment(segments, 'ai-review').growFactor).toBeCloseTo(96.77, 2)
  })

  it('keeps a pending step visible without stealing its share from the measured steps', () => {
    const segments = buildGanttSegments([
      buildStep({
        step: 'setup',
        label: 'Setup',
        durationSeconds: 60,
        isAnomaly: false,
        status: 'completed',
      }),
      buildStep({
        step: 'human-review',
        label: 'Human',
        durationSeconds: 0,
        isAnomaly: false,
        status: 'pending',
      }),
    ])

    expect(mustSegment(segments, 'setup').growFactor).toBe(94)
    expect(mustSegment(segments, 'human-review').growFactor).toBe(6)
  })

  it('shares the pending space between every step that has not started', () => {
    const segments = buildGanttSegments([
      buildStep({
        step: 'plan',
        label: 'Plan',
        durationSeconds: 0,
        isAnomaly: false,
        status: 'pending',
      }),
      buildStep({
        step: 'implement',
        label: 'Implement',
        durationSeconds: 0,
        isAnomaly: false,
        status: 'pending',
      }),
    ])

    expect(segments.map((segment) => segment.growFactor)).toStrictEqual([3, 3])
  })

  it('assigns semantic tones by step status or 20-minute duration threshold', () => {
    const segments = buildGanttSegments([
      buildStep({
        step: 'setup',
        label: 'Setup',
        durationSeconds: 60,
        isAnomaly: false,
        status: 'completed',
      }),
      buildStep({
        step: 'plan',
        label: 'Plan',
        durationSeconds: 60,
        isAnomaly: false,
        status: 'running',
      }),
      buildStep({
        step: 'implement',
        label: 'Implement',
        durationSeconds: 1500,
        isAnomaly: false,
        status: 'completed',
      }),
      buildStep({
        step: 'create-pr',
        label: 'PR',
        durationSeconds: 60,
        isAnomaly: true,
        status: 'anomaly',
      }),
      buildStep({
        step: 'ai-review',
        label: 'AI Review',
        durationSeconds: 60,
        isAnomaly: false,
        status: 'suspended',
      }),
      buildStep({
        step: 'human-review',
        label: 'Human',
        durationSeconds: 0,
        isAnomaly: false,
        status: 'pending',
      }),
    ])

    expect(segments.map((segment) => [segment.step.step, segment.tone])).toStrictEqual([
      ['setup', 'teal'],
      ['plan', 'cobalt'],
      ['implement', 'amber'],
      ['create-pr', 'crimson'],
      ['ai-review', 'crimson'],
      ['human-review', 'neutral'],
    ])
  })
})
