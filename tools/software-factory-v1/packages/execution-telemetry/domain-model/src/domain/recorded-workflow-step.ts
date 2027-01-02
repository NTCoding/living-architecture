import type { RunActivity } from '@software-factory/execution-telemetry-published-language'
import type { RecordedToolCall } from './recorded-tool-call'

/** What the factory itself does in the steps in which no agent works. */
const WORK_OF_THE_FACTORY: ReadonlyMap<string, string> = new Map([
  ['load-issue', 'Reading the GitHub issue'],
  ['prepare-branch', 'Creating the branch'],
  ['install-dependencies', 'Installing the packages'],
  ['publish-plan', 'Posting the plan on the GitHub issue'],
  ['push-branch', 'Pushing the commits to GitHub'],
  ['open-pull-request', 'Opening the pull request'],
  ['open-pull-request-branch', 'Getting the branch of the pull request'],
  ['open-pull-request-review', 'Getting the code of the pull request'],
  ['publish-review-findings', 'Posting the findings on the pull request'],
  ['wait-for-coderabbit', 'Waiting for the review of CodeRabbit'],
  ['wait-for-github-checks', 'Waiting for the checks on GitHub'],
  ['collect-feedback', 'Reading the comments on the pull request'],
  ['reply-to-review-comment', 'Replying to the comments on the pull request'],
  ['mark-ready-for-human', 'Marking the pull request as ready for review'],
])

/** The reviewers work at the same time. */
const SIMULTANEOUS_STEPS: readonly string[] = [
  'architecture-review',
  'code-review',
  'bug-scanner',
  'task-check',
]

/** @riviere-role value-object */
export class RecordedWorkflowStep {
  declare private readonly brand: 'RecordedWorkflowStep'

  private constructor(
    private readonly workflowStepName: string,
    private readonly startedAt: string,
    private readonly endedAt: string,
    private readonly isOpen: boolean,
  ) {}

  static fromRecording(recording: {
    readonly workflowStepName: string
    readonly startedAt: string
    readonly endedAt: string | null
    readonly runLastActiveAt: string
  }): RecordedWorkflowStep {
    return new RecordedWorkflowStep(
      recording.workflowStepName,
      recording.startedAt,
      recording.endedAt ?? recording.runLastActiveAt,
      recording.endedAt === null,
    )
  }

  /**
   * A step without an end was cut off when a step came after it, because its process stopped.
   * Nobody recorded when that happened, so its time doesn't count.
   */
  followedBy(later: readonly RecordedWorkflowStep[]): RecordedWorkflowStep {
    return later.some((step) => !this.runsNextTo(step)) ? this.cutOff() : this
  }

  cutOff(): RecordedWorkflowStep {
    return this.isOpen
      ? new RecordedWorkflowStep(this.workflowStepName, this.startedAt, this.startedAt, false)
      : this
  }

  isOneOf(workflowStepNames: readonly string[]): boolean {
    return workflowStepNames.includes(this.workflowStepName)
  }

  /** A review cycle starts at the same moment as its first step. */
  hasStartedAfter(step: RecordedWorkflowStep): boolean {
    return this.startedAt >= step.startedAt
  }

  period(): { readonly startedAt: string; readonly endedAt: string } {
    return { startedAt: this.startedAt, endedAt: this.endedAt }
  }

  /** What happens in this step at the moment. */
  activity(newestToolCall: RecordedToolCall | undefined): RunActivity {
    const work = WORK_OF_THE_FACTORY.get(this.workflowStepName)
    if (work !== undefined) {
      return { doing: work }
    }
    return newestToolCall?.isSince(this.startedAt) === true
      ? newestToolCall.activity()
      : { doing: 'Starting the agent' }
  }

  private runsNextTo(step: RecordedWorkflowStep): boolean {
    return (
      this.workflowStepName !== step.workflowStepName &&
      this.isOneOf(SIMULTANEOUS_STEPS) &&
      step.isOneOf(SIMULTANEOUS_STEPS)
    )
  }
}
