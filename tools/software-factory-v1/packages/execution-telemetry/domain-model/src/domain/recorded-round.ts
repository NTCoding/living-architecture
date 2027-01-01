import {
  REVIEWER_NAMES,
  type ReviewerVerdict,
  type StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { ElapsedTime } from './elapsed-time'
import type { RecordedReview } from './recorded-review'
import type { RecordedWorkflowStep } from './recorded-workflow-step'

const FIX_STEPS = [
  'plan-responses',
  'wait-for-responses-approval',
  'record-approved-responses',
  'address-feedback',
  'push-branch',
  'plan-review-replies',
  'reply-to-review-comment',
  'close-review-replies',
]

/**
 * What a round starts with. The agents review the change, the factory only looks at the checks on
 * GitHub, or the agents start with the comments that are already on the pull request.
 */
type RoundStart = 'ai-review' | 'github-checks' | 'comments'

type Stop = Omit<StepTiming, 'status'>

interface RoundRecording {
  readonly startsWith: RoundStart
  /** In the order in which they started. */
  readonly steps: readonly RecordedWorkflowStep[]
  readonly reviews: readonly RecordedReview[]
  /** How many problems the round found, or undefined until it looked everywhere. */
  readonly findings: number | undefined
  /** How many checks on GitHub failed, or undefined until they are done. */
  readonly failedChecks: number | undefined
  /** How many problems the agents solved, or undefined until they are done. */
  readonly fixed: number | undefined
}

/**
 * One round of the work on a pull request: what it found and how the agents fixed that.
 * @riviere-role value-object
 */
export class RecordedRound {
  declare private readonly brand: 'RecordedRound'

  private constructor(private readonly recording: RoundRecording) {}

  static fromRecording(recording: RoundRecording): RecordedRound {
    const { steps } = recording
    return new RecordedRound({
      ...recording,
      steps: steps.map((step, position) => step.followedBy(steps.slice(position + 1))),
    })
  }

  /** Another round came after this one, so none of its steps still goes on. */
  followedByAnotherRound(): RecordedRound {
    return new RecordedRound({
      ...this.recording,
      steps: this.recording.steps.map((step) => step.cutOff()),
    })
  }

  hasReview(): boolean {
    return this.recording.startsWith === 'ai-review'
  }

  hasStarted(): boolean {
    return this.recording.steps.length > 0
  }

  newestStep(): RecordedWorkflowStep | undefined {
    return this.recording.steps.at(-1)
  }

  /** The stops on the timeline. A round that found nothing has nothing to fix. */
  stops(reviewNumber: number): readonly Stop[] {
    const { startsWith, steps, findings, failedChecks, fixed } = this.recording
    if (steps.length === 0) {
      return []
    }
    const fixSteps =
      startsWith === 'comments' ? steps : steps.filter((step) => step.isOneOf(FIX_STEPS))
    const found = startsWith === 'github-checks' ? failedChecks : findings
    const look: Stop = {
      step: startsWith === 'github-checks' ? 'github-checks' : 'ai-review',
      label: startsWith === 'github-checks' ? 'GitHub checks' : `AI review ${String(reviewNumber)}`,
      durationSeconds: secondsOf(steps.filter((step) => !step.isOneOf(FIX_STEPS))),
      ...(found === undefined ? {} : { findings: found }),
    }
    const fix: Stop = {
      step: 'fix',
      label: 'Fix',
      durationSeconds: secondsOf(fixSteps),
      ...(fixed === undefined ? {} : { fixed }),
    }
    return [
      ...(startsWith === 'comments' ? [] : [look]),
      ...(findings === 0 || fixSteps.length === 0 ? [] : [fix]),
    ]
  }

  verdicts(): readonly ReviewerVerdict[] {
    return REVIEWER_NAMES.flatMap((reviewer) =>
      this.recording.reviews
        .map((review) => review.verdictOf(reviewer))
        .filter((verdict) => verdict !== undefined)
        .slice(0, 1),
    )
  }
}

function secondsOf(steps: readonly RecordedWorkflowStep[]): number {
  return ElapsedTime.fromPeriods(steps.map((step) => step.period())).inSeconds()
}
