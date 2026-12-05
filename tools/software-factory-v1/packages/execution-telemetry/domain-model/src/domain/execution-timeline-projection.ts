import type {
  ExecutionRunSummary,
  ExecutionStepName,
  ExecutionStepStatus,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role domain-error */
export class ExecutionRunNotFoundError extends Error {
  constructor(runId: string) {
    super(`Execution run '${runId}' was not found.`)
    this.name = 'ExecutionRunNotFoundError'
  }
}

/** @riviere-role value-object */
export class StepAnomalyBudget {
  declare private readonly brand: 'StepAnomalyBudget'

  private constructor(readonly maxDurationSeconds: number) {}

  static fromSeconds(seconds: number): StepAnomalyBudget {
    return new StepAnomalyBudget(seconds)
  }

  isExceeded(durationSeconds: number): boolean {
    return durationSeconds > this.maxDurationSeconds
  }
}

interface GanttSegmentProjection {
  readonly step: ExecutionStepName
  readonly label: string
  readonly durationSeconds: number
  readonly percentage: number
  readonly isAnomaly: boolean
  readonly status: ExecutionStepStatus
}

function classifyStep(step: StepTiming, budget: StepAnomalyBudget): StepTiming {
  const exceeded = budget.isExceeded(step.durationSeconds)
  const status: ExecutionStepStatus =
    exceeded && step.status !== 'suspended' ? 'anomaly' : step.status
  return {
    ...step,
    isAnomaly: exceeded || step.isAnomaly,
    status,
  }
}

function computeSegments(steps: readonly StepTiming[]): readonly GanttSegmentProjection[] {
  const totalSeconds = steps.reduce((sum, step) => sum + step.durationSeconds, 0)
  return steps.map((step) => ({
    step: step.step,
    label: step.label,
    durationSeconds: step.durationSeconds,
    percentage:
      totalSeconds === 0 ? 0 : Math.round((step.durationSeconds / totalSeconds) * 1000) / 10,
    isAnomaly: step.isAnomaly,
    status: step.status,
  }))
}

/** @riviere-role value-object */
export class ExecutionTimeline {
  declare private readonly brand: 'ExecutionTimeline'

  private constructor(
    private readonly projectedRun: ExecutionRunSummary,
    private readonly projectedSegments: readonly GanttSegmentProjection[],
  ) {}

  static fromRun(run: ExecutionRunSummary, budgetSeconds = 1200): ExecutionTimeline {
    const budget = StepAnomalyBudget.fromSeconds(budgetSeconds)
    const classifiedSteps = run.steps.map((step) => classifyStep(step, budget))
    const hasAnomaly = run.hasAnomaly || classifiedSteps.some((step) => step.isAnomaly)
    return new ExecutionTimeline(
      {
        ...run,
        hasAnomaly,
        steps: classifiedSteps,
      },
      computeSegments(classifiedSteps),
    )
  }

  run(): ExecutionRunSummary {
    return this.projectedRun
  }

  segments(): readonly GanttSegmentProjection[] {
    return this.projectedSegments
  }
}
