import {
  EXECUTION_STEP_NAMES,
  REVIEWER_NAMES,
  type ExecutionBoardColumn,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type ExecutionStepName,
  type ReviewerVerdict,
  type StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import type { RecordedWorkflowStep } from './recorded-workflow-step'

const STEP_LABELS: Readonly<Record<ExecutionStepName, string>> = {
  setup: 'Setup',
  plan: 'Plan',
  implement: 'Implement',
  'create-pr': 'PR',
  'ai-review': 'AI Review',
  'human-review': 'Human',
}

/** @riviere-role value-object */
export class ExecutionRun {
  declare private readonly brand: 'ExecutionRun'

  private constructor(
    private readonly runId: string,
    private readonly issueNumber: number,
    private readonly ended: boolean,
    private readonly updatedAt: string,
    private readonly recordedSteps: readonly RecordedWorkflowStep[],
  ) {}

  static fromRecording(recording: {
    readonly runId: string
    readonly issueNumber: number
    readonly ended: boolean
    readonly updatedAt: string
    readonly recordedSteps: readonly RecordedWorkflowStep[]
  }): ExecutionRun {
    return new ExecutionRun(
      recording.runId,
      recording.issueNumber,
      recording.ended,
      recording.updatedAt,
      recording.recordedSteps,
    )
  }

  status(): ExecutionRunStatus {
    if (this.recordedSteps.length === 0) {
      return 'queued'
    }
    if (this.recordedSteps.some((step) => step.hasFailed())) {
      return 'failed'
    }
    return this.ended ? 'completed' : 'running'
  }

  boardColumn(): ExecutionBoardColumn {
    if (this.hasStarted('human-review')) {
      return 'human-review'
    }
    if (this.hasStarted('ai-review')) {
      return 'ai-review'
    }
    return EXECUTION_STEP_NAMES.some((step) => this.hasStarted(step)) ? 'implementing' : 'queued'
  }

  steps(): readonly StepTiming[] {
    return EXECUTION_STEP_NAMES.filter((step) => this.hasStarted(step)).map((step) =>
      this.timingOf(step),
    )
  }

  verdicts(): readonly ReviewerVerdict[] {
    return REVIEWER_NAMES.flatMap((reviewer) =>
      this.recordedSteps
        .map((step) => step.verdictOf(reviewer))
        .filter((verdict) => verdict !== undefined)
        .slice(0, 1),
    )
  }

  toSummary(): ExecutionRunSummary {
    const steps = this.steps()
    return {
      runId: this.runId,
      issueNumber: this.issueNumber,
      status: this.status(),
      boardColumn: this.boardColumn(),
      totalDurationSeconds: steps.reduce((total, step) => total + step.durationSeconds, 0),
      hasAnomaly: false,
      steps,
      verdicts: this.verdicts(),
      updatedAt: this.updatedAt,
    }
  }

  private hasStarted(executionStep: ExecutionStepName): boolean {
    return this.recordedSteps.some((step) => step.isPartOf(executionStep))
  }

  private timingOf(executionStep: ExecutionStepName): StepTiming {
    const recorded = this.recordedSteps.filter((step) => step.isPartOf(executionStep))
    return {
      step: executionStep,
      label: STEP_LABELS[executionStep],
      durationSeconds: recorded.reduce((total, step) => total + step.durationSeconds(), 0),
      isAnomaly: false,
      status: recorded.every((step) => step.hasEnded()) ? 'completed' : 'running',
    }
  }
}
