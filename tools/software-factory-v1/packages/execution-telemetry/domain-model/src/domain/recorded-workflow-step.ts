import type {
  ExecutionStepName,
  ReviewerName,
  ReviewerVerdict,
} from '@software-factory/execution-telemetry-published-language'
import { ElapsedTime } from './elapsed-time'

const WORKFLOW_STEPS_BY_EXECUTION_STEP: Readonly<Record<ExecutionStepName, readonly string[]>> = {
  setup: ['load-issue', 'prepare-branch', 'install-dependencies'],
  plan: ['draft-plan', 'publish-plan', 'wait-for-plan-clarification'],
  implement: ['implement', 'push-branch'],
  'create-pr': ['draft-pull-request', 'open-pull-request'],
  'ai-review': [
    'open-review-cycle',
    'review-cycle',
    'architecture-review',
    'code-review',
    'bug-scanner',
    'collect-verdicts',
    'publish-review-findings',
    'wait-for-coderabbit',
    'address-feedback',
    'plan-review-replies',
    'reply-to-review-comment',
    'close-review-replies',
  ],
  'human-review': ['mark-ready-for-human'],
}

const WORKFLOW_STEP_BY_REVIEWER: Readonly<Record<ReviewerName, string>> = {
  arch: 'architecture-review',
  'code-review': 'code-review',
  bugs: 'bug-scanner',
  coderabbit: 'wait-for-coderabbit',
}

/** @riviere-role value-object */
export class RecordedWorkflowStep {
  declare private readonly brand: 'RecordedWorkflowStep'

  private constructor(
    private readonly workflowStepName: string,
    private readonly elapsed: ElapsedTime,
    private readonly ended: boolean,
    private readonly failed: boolean,
  ) {}

  static fromRecording(recording: {
    readonly workflowStepName: string
    readonly startedAt: string
    readonly endedAt: string | null
    readonly runLastActiveAt: string
    readonly failed: boolean
  }): RecordedWorkflowStep {
    return new RecordedWorkflowStep(
      recording.workflowStepName,
      ElapsedTime.fromTimestamps(
        recording.startedAt,
        recording.endedAt ?? recording.runLastActiveAt,
      ),
      recording.endedAt !== null,
      recording.failed,
    )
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

  hasFailed(): boolean {
    return this.failed
  }

  verdictOf(reviewer: ReviewerName): ReviewerVerdict | undefined {
    if (this.workflowStepName !== WORKFLOW_STEP_BY_REVIEWER[reviewer]) {
      return undefined
    }
    if (this.ended) {
      return { reviewer, status: 'passed', detail: 'review step completed, findings not recorded' }
    }
    return { reviewer, status: 'waiting', detail: 'review step in progress' }
  }
}
