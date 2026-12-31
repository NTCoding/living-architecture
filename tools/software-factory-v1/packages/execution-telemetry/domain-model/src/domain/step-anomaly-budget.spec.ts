import { describe, expect, it } from 'vitest'
import { StepAnomalyBudget } from './step-anomaly-budget'

describe('StepAnomalyBudget', () => {
  it('is exceeded by a duration above the budget', () => {
    expect(StepAnomalyBudget.fromSeconds(1200).isExceeded(1201)).toBe(true)
  })

  it('allows a duration equal to the budget', () => {
    expect(StepAnomalyBudget.fromSeconds(1200).isExceeded(1200)).toBe(false)
  })
})
