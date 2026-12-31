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
    return new TimelineStep({
      ...timing,
      isAnomaly: true,
      status: timing.status === 'suspended' ? 'suspended' : 'anomaly',
    })
  }

  isAnomaly(): boolean {
    return this.timing.isAnomaly
  }

  durationSeconds(): number {
    return this.timing.durationSeconds
  }

  toTiming(): StepTiming {
    return this.timing
  }

  toSegment(timelineSeconds: number): StepTiming & { readonly percentage: number } {
    return { ...this.timing, percentage: this.percentageOf(timelineSeconds) }
  }

  private percentageOf(timelineSeconds: number): number {
    if (timelineSeconds === 0) {
      return 0
    }
    return Math.round((this.timing.durationSeconds / timelineSeconds) * 1000) / 10
  }
}
