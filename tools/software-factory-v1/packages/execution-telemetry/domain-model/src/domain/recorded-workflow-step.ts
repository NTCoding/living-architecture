import type { ExecutionStepName } from '@software-factory/execution-telemetry-published-language'
import { ElapsedTime } from './elapsed-time'

const WORKFLOW_STEPS_BY_EXECUTION_STEP: Readonly<Record<ExecutionStepName, readonly string[]>> = {
  setup: ['load-issue', 'prepare-branch', 'install-dependencies'],
  plan: ['draft-plan', 'publish-plan', 'wait-for-plan-approval', 'wait-for-plan-clarification'],
  implement: ['implement', 'push-branch'],
  'create-pr': ['draft-pull-request', 'open-pull-request'],
  'ai-review': [
    'open-review-cycle',
    'review-cycle',
    'review-pull-request',
    'address-pull-request-feedback',
  ],
  'human-review': ['mark-ready-for-human'],
}

/** @riviere-role value-object */
export class RecordedWorkflowStep {
  declare private readonly brand: 'RecordedWorkflowStep'

  private constructor(
    private readonly workflowStepName: string,
    private readonly elapsed: ElapsedTime,
    private readonly ended: boolean,
  ) {}

  static fromRecording(recording: {
    readonly workflowStepName: string
    readonly startedAt: string
    readonly endedAt: string | null
    readonly runLastActiveAt: string
  }): RecordedWorkflowStep {
    return new RecordedWorkflowStep(
      recording.workflowStepName,
      ElapsedTime.fromTimestamps(
        recording.startedAt,
        recording.endedAt ?? recording.runLastActiveAt,
      ),
      recording.endedAt !== null,
    )
  }

  /**
   * A step without an end was cut off when another step followed it, because its process stopped.
   * Nobody recorded when that happened, so its time doesn't count.
   */
  followedByAnotherStep(): RecordedWorkflowStep {
    return this.ended
      ? this
      : new RecordedWorkflowStep(this.workflowStepName, ElapsedTime.fromMilliseconds(0), true)
  }

  isPartOf(executionStep: ExecutionStepName): boolean {
    return WORKFLOW_STEPS_BY_EXECUTION_STEP[executionStep].includes(this.workflowStepName)
  }

  durationSeconds(): number {
    return this.elapsed.inSeconds()
  }

  hasEnded(): boolean {
    return this.ended
  }
}
