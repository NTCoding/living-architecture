import {
  EXECUTION_STEP_NAMES,
  REVIEWER_NAMES,
  type ExecutionBoardColumn,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type ExecutionStepName,
  type ExecutionStepStatus,
  type GithubChecks,
  type ReviewerVerdict,
  type RunSettings,
  type RunWait,
  type StepTiming,
} from '@software-factory/execution-telemetry-published-language'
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

const STOPPED_TEXT =
  'The process that worked on this run is gone. Continue, and the run carries on with the step it was in.'

interface RunRecording {
  readonly runId: string
  readonly issueNumber: number
  readonly status: Exclude<ExecutionRunStatus, 'queued'>
  readonly updatedAt: string
  /** The run that is the newest one on the issue or on its pull request. */
  readonly newestRun: {
    readonly runId: string
    readonly number: number
    readonly hasProcess: boolean
  }
  /** In the order in which they started. */
  readonly recordedSteps: readonly RecordedWorkflowStep[]
  readonly reviews: readonly RecordedReview[]
  readonly githubChecks?: GithubChecks | undefined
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
    const recordedSteps = recording.recordedSteps.map((step, position, steps) =>
      position === steps.length - 1 ? step : step.followedByAnotherStep(),
    )
    return new ExecutionRun({ ...recording, recordedSteps })
  }

  status(): ExecutionRunStatus {
    const { status, recordedSteps } = this.recording
    if (status !== 'running') {
      return status
    }
    if (this.hasLostItsProcess()) {
      return 'suspended'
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
    const { runId, issueNumber, updatedAt, settings, pullRequest, githubChecks } = this.recording
    const waitsFor = this.waitsFor()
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
      ...(githubChecks === undefined ? {} : { githubChecks }),
      updatedAt,
    }
  }

  private failureReason(): string | undefined {
    return this.status() === 'failed'
      ? (this.recording.failureReason ?? 'The run failed without a reason.')
      : undefined
  }

  private waitsFor(): RunWait | undefined {
    if (!this.hasLostItsProcess()) {
      return this.recording.waitsFor
    }
    const { runId, number } = this.recording.newestRun
    return { kind: 'stopped', text: STOPPED_TEXT, replies: ['continue'], number, runId }
  }

  /** The process records the end of its run, so a run without either was cut off. */
  private hasLostItsProcess(): boolean {
    const { status, newestRun } = this.recording
    return status === 'running' && !newestRun.hasProcess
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
    const status = this.status()
    if (isLatest && (status === 'suspended' || status === 'failed')) {
      return status
    }
    return recorded.every((step) => step.hasEnded()) ? 'completed' : 'running'
  }
}
