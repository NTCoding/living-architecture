import type {
  ReviewerName,
  ReviewerVerdict,
} from '@software-factory/execution-telemetry-published-language'

const WORKFLOW_STEP_BY_REVIEWER: Readonly<Record<ReviewerName, string>> = {
  arch: 'architecture-review',
  'code-review': 'code-review',
  bugs: 'bug-scanner',
  'task-check': 'task-check',
  coderabbit: 'wait-for-coderabbit',
}

const VERDICT_BY_RECORDED_RESULT: Readonly<
  Record<string, Pick<ReviewerVerdict, 'status' | 'detail'>>
> = {
  APPROVED: { status: 'passed' },
  RATE_LIMITED: { status: 'pending', detail: 'rate limited' },
  OPEN_FEEDBACK: { status: 'findings' },
  reviewed: { status: 'passed', detail: 'reviewed' },
  'rate-limited': { status: 'pending', detail: 'rate limited' },
  'not-reviewed': { status: 'pending', detail: 'not reviewed' },
  UNFINISHED: { status: 'pending', detail: 'did not finish' },
}

/**
 * What a workflow recorded about the work of one reviewer in its newest review.
 * @riviere-role value-object
 */
export class RecordedReview {
  declare private readonly brand: 'RecordedReview'

  private constructor(
    private readonly workflowStepName: string,
    private readonly result: string | undefined,
    private readonly reasonItStopped: string | undefined,
  ) {}

  static fromRecording(recording: {
    readonly workflowStepName: string
    readonly result: string | undefined
    readonly reasonItStopped?: string | undefined
  }): RecordedReview {
    return new RecordedReview(
      recording.workflowStepName,
      recording.result,
      recording.reasonItStopped,
    )
  }

  verdictOf(reviewer: ReviewerName): ReviewerVerdict | undefined {
    if (this.workflowStepName !== WORKFLOW_STEP_BY_REVIEWER[reviewer]) {
      return undefined
    }
    if (this.result === undefined) {
      return { reviewer, status: 'waiting' }
    }
    const verdict = VERDICT_BY_RECORDED_RESULT[this.result] ?? {
      status: 'pending',
      detail: this.result,
    }
    return this.reasonItStopped === undefined
      ? { reviewer, ...verdict }
      : { reviewer, ...verdict, detail: `did not finish: ${this.reasonItStopped}` }
  }
}
