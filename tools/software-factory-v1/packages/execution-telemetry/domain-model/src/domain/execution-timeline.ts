import type {
  ExecutionRunSummary,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { StepAnomalyBudget } from './step-anomaly-budget'
import { TimelineStep } from './timeline-step'

/** @riviere-role value-object */
export class ExecutionTimeline {
  declare private readonly brand: 'ExecutionTimeline'

  private constructor(
    private readonly recordedRun: ExecutionRunSummary,
    private readonly steps: readonly TimelineStep[],
  ) {}

  static fromRun(run: ExecutionRunSummary, budgetSeconds = 1200): ExecutionTimeline {
    const budget = StepAnomalyBudget.fromSeconds(budgetSeconds)
    return new ExecutionTimeline(
      run,
      run.steps.map((timing) => TimelineStep.fromTiming(timing, budget)),
    )
  }

  run(): ExecutionRunSummary {
    return {
      ...this.recordedRun,
      hasAnomaly: this.recordedRun.hasAnomaly || this.steps.some((step) => step.isAnomaly()),
      steps: this.steps.map((step) => step.toTiming()),
    }
  }

  segments(): readonly (StepTiming & { readonly percentage: number })[] {
    const timelineSeconds = this.steps.reduce((total, step) => total + step.durationSeconds(), 0)
    return this.steps.map((step) => step.toSegment(timelineSeconds))
  }
}
