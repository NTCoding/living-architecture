import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { StepAnomalyBudget } from './step-anomaly-budget'
import { TimelineStep } from './timeline-step'

const BUDGET = StepAnomalyBudget.fromSeconds(1200)

const TIMING: StepTiming = {
  step: 'implement',
  label: 'Implement',
  durationSeconds: 600,
  isAnomaly: false,
  status: 'completed',
}

describe('TimelineStep', () => {
  it('leaves the timing of a step within the budget unchanged', () => {
    expect(TimelineStep.fromTiming(TIMING, BUDGET).toTiming()).toStrictEqual(TIMING)
  })

  it('marks a step above the budget as an anomaly', () => {
    const step = TimelineStep.fromTiming({ ...TIMING, durationSeconds: 1800 }, BUDGET)

    expect(step.toTiming()).toStrictEqual({
      ...TIMING,
      durationSeconds: 1800,
      isAnomaly: true,
      status: 'anomaly',
    })
  })

  it('leaves the status of a suspended step above the budget unchanged', () => {
    const step = TimelineStep.fromTiming(
      { ...TIMING, durationSeconds: 1800, status: 'suspended' },
      BUDGET,
    )

    expect(step.toTiming().status).toBe('suspended')
  })

  it('is an anomaly when the recorded timing already is one', () => {
    expect(TimelineStep.fromTiming({ ...TIMING, isAnomaly: true }, BUDGET).isAnomaly()).toBe(true)
  })

  it('returns the recorded duration', () => {
    expect(TimelineStep.fromTiming(TIMING, BUDGET).durationSeconds()).toBe(600)
  })

  it('rounds the percentage of its segment to 1 decimal', () => {
    expect(TimelineStep.fromTiming(TIMING, BUDGET).toSegment(1800)).toStrictEqual({
      ...TIMING,
      percentage: 33.3,
    })
  })

  it('has a segment of 0 percent on a timeline without a duration', () => {
    const step = TimelineStep.fromTiming({ ...TIMING, durationSeconds: 0 }, BUDGET)

    expect(step.toSegment(0).percentage).toBe(0)
  })
})
