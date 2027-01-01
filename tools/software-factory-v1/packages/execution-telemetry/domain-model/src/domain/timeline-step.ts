import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import type { StepAnomalyBudget } from './step-anomaly-budget'

/** @riviere-role value-object */
export class TimelineStep {
  declare private readonly brand: 'TimelineStep'

  private constructor(private readonly timing: StepTiming) {}

  static fromTiming(timing: StepTiming, budget: StepAnomalyBudget): TimelineStep {
    if (!budget.isExceeded(timing.durationSeconds)) {
      return new TimelineStep(timing)
    }
    const hasStopped = timing.status === 'suspended' || timing.status === 'failed'
    return new TimelineStep({
      ...timing,
      isAnomaly: true,
      status: hasStopped ? timing.status : 'anomaly',
    })
  }

  isAnomaly(): boolean {
    return this.timing.isAnomaly
  }

  toTiming(): StepTiming {
    return this.timing
  }
}
