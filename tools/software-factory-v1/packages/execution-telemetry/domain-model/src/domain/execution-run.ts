import {
  EXECUTION_STEP_NAMES,
  REVIEWER_NAMES,
  type ExecutionBoardColumn,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type ExecutionStepName,
  type ExecutionStepStatus,
  type ReviewerVerdict,
  type RunSettings,
  type RunWait,
  type StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { ElapsedTime } from './elapsed-time'
import type { RecordedReview } from './recorded-review'
import type { RecordedWorkflowStep } from './recorded-workflow-step'

const STEP_LABELS: Readonly<Record<ExecutionStepName, string>> = {
  setup: 'Setup',
  plan: 'Plan',
  implement: 'Implement',
  'create-pr': 'PR',
  'ai-review': 'AI Review',
  'human-review': 'Human',
}

/** No agent may work longer than this without a result, so a longer silence means it is gone. */
const LONGEST_SILENCE_SECONDS = 90 * 60

interface RunRecording {
  readonly runId: string
  readonly issueNumber: number
  readonly status: Exclude<ExecutionRunStatus, 'queued'>
  readonly updatedAt: string
  readonly readAt: string
  readonly recordedSteps: readonly RecordedWorkflowStep[]
  readonly reviews: readonly RecordedReview[]
  readonly waitsFor?: RunWait | undefined
  readonly failureReason?: string | undefined
  readonly settings?: RunSettings | undefined
  readonly pullRequest?: { readonly number: number; readonly url: string } | undefined
}

/**
 * The work on one issue, from the run that builds it to the runs that review and change its pull
 * request afterwards.
 * @riviere-role value-object
 */
export class ExecutionRun {
  declare private readonly brand: 'ExecutionRun'

  private constructor(private readonly recording: RunRecording) {}

  static fromRecording(recording: RunRecording): ExecutionRun {
    return new ExecutionRun(recording)
  }

  status(): ExecutionRunStatus {
    const { status, recordedSteps } = this.recording
    if (status !== 'running') {
      return status
    }
    if (this.hasGoneSilent()) {
      return 'failed'
    }
    return recordedSteps.length === 0 ? 'queued' : 'running'
  }

  boardColumn(): ExecutionBoardColumn {
    if (this.hasStarted('human-review') && !this.isBackInReview()) {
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
      this.recording.reviews
        .map((review) => review.verdictOf(reviewer))
        .filter((verdict) => verdict !== undefined)
        .slice(0, 1),
    )
  }

  toSummary(): ExecutionRunSummary {
    const steps = this.steps()
    const { runId, issueNumber, updatedAt, waitsFor, settings, pullRequest } = this.recording
    const failureReason = this.failureReason()
    return {
      runId,
      issueNumber,
      status: this.status(),
      boardColumn: this.boardColumn(),
      ...(pullRequest === undefined
        ? {}
        : { prNumber: pullRequest.number, prUrl: pullRequest.url }),
      totalDurationSeconds: steps.reduce((total, step) => total + step.durationSeconds, 0),
      hasAnomaly: false,
      ...(waitsFor === undefined ? {} : { waitsFor }),
      ...(failureReason === undefined ? {} : { failureReason }),
      ...(settings === undefined ? {} : { settings }),
      steps,
      verdicts: this.verdicts(),
      updatedAt,
    }
  }

  private failureReason(): string | undefined {
    if (this.status() !== 'failed') {
      return undefined
    }
    if (this.hasGoneSilent()) {
      return 'The run stopped without a result. It recorded nothing for more than 90 minutes.'
    }
    return this.recording.failureReason ?? 'The run failed without a reason.'
  }

  private hasGoneSilent(): boolean {
    const { status, updatedAt, readAt } = this.recording
    return (
      status === 'running' &&
      ElapsedTime.fromTimestamps(updatedAt, readAt).inSeconds() > LONGEST_SILENCE_SECONDS
    )
  }

  /** A person already had the pull request, and the factory now reviews or changes it again. */
  private isBackInReview(): boolean {
    return (
      this.status() !== 'completed' &&
      this.recording.recordedSteps.at(-1)?.isPartOf('ai-review') === true
    )
  }

  private hasStarted(executionStep: ExecutionStepName): boolean {
    return this.recording.recordedSteps.some((step) => step.isPartOf(executionStep))
  }

  private timingOf(executionStep: ExecutionStepName): StepTiming {
    const recorded = this.recording.recordedSteps.filter((step) => step.isPartOf(executionStep))
    return {
      step: executionStep,
      label: STEP_LABELS[executionStep],
      durationSeconds: recorded.reduce((total, step) => total + step.durationSeconds(), 0),
      isAnomaly: false,
      status: this.stepStatusOf(executionStep, recorded),
    }
  }

  private stepStatusOf(
    executionStep: ExecutionStepName,
    recorded: readonly RecordedWorkflowStep[],
  ): ExecutionStepStatus {
    const isLatest = this.recording.recordedSteps.at(-1)?.isPartOf(executionStep) === true
    if (isLatest && this.recording.status === 'suspended') {
      return 'suspended'
    }
    return recorded.every((step) => step.hasEnded()) ? 'completed' : 'running'
  }
}
