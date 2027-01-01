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

  it.each(['suspended', 'failed'] as const)(
    'leaves the status of a %s step above the budget unchanged',
    (status) => {
      const step = TimelineStep.fromTiming({ ...TIMING, durationSeconds: 1800, status }, BUDGET)

      expect(step.toTiming().status).toBe(status)
    },
  )

  it('is an anomaly when the recorded timing already is one', () => {
    expect(TimelineStep.fromTiming({ ...TIMING, isAnomaly: true }, BUDGET).isAnomaly()).toBe(true)
  })
})
