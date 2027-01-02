import type {
  AgentConversation,
  ExecutionBoardColumn,
  ExecutionRunStatus,
  ExecutionRunSummary,
  PlanApproval,
  ExecutionStepName,
  GithubChecks,
  ReviewFinding,
  ReviewerVerdict,
  RunActivity,
  RunSettings,
  RunWait,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { ElapsedTime } from './elapsed-time'
import type { RecordedRound } from './recorded-round'
import type { RecordedToolCall } from './recorded-tool-call'
import type { RecordedWorkflowStep } from './recorded-workflow-step'

interface Stage {
  readonly step: ExecutionStepName
  readonly label: string
  readonly workflowSteps: readonly string[]
}

const STAGES_OF_A_BUILD: readonly Stage[] = [
  {
    step: 'setup',
    label: 'Setup',
    workflowSteps: ['load-issue', 'prepare-branch', 'install-dependencies'],
  },
  {
    step: 'plan',
    label: 'Plan',
    workflowSteps: ['draft-plan', 'publish-plan', 'wait-for-plan-approval'],
  },
  {
    step: 'implement',
    label: 'Implement',
    workflowSteps: [
      'implement',
      'push-branch',
      'draft-pull-request',
      'open-pull-request',
      'open-review-cycle',
    ],
  },
]

const YOUR_REVIEW: Stage = {
  step: 'human-review',
  label: 'Your review',
  workflowSteps: ['mark-ready-for-human'],
}

const LOST_ITS_PROCESS: AgentConversation = {
  kind: 'problem',
  title: 'The agents stopped before they finished',
  raisedBy: 'factory',
  context:
    'The process that worked on this ticket is gone, for example because the computer restarted. The work that was finished is still there.',
  request: 'Should the agents continue?',
  needs: 'If you continue, they go on with the step that they were in.',
  messages: [],
  resolved: false,
  number: 1,
}

type Stop = Omit<StepTiming, 'status'>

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
  /** The steps that build the ticket, without its review rounds, in the order of their starts. */
  readonly buildSteps: readonly RecordedWorkflowStep[]
  /** The review rounds of the run that builds the ticket, with the oldest one first. */
  readonly rounds: readonly RecordedRound[]
  /** The rounds of the later runs on the pull request, with the oldest one first. */
  readonly laterRounds: readonly RecordedRound[]
  readonly newestToolCall?: RecordedToolCall | undefined
  /** What the agents raised, in the order in which they did. */
  readonly conversations: readonly AgentConversation[]
  readonly worktree?: string | undefined
  readonly githubChecks?: GithubChecks | undefined
  /** Who still asked for changes on GitHub when the newest run ended. */
  readonly changesRequestedBy: readonly string[]
  readonly waitsFor?: RunWait | undefined
  readonly failureReason?: string | undefined
  readonly settings?: RunSettings | undefined
  readonly planApproval?: PlanApproval | undefined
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
    const { buildSteps } = recording
    return new ExecutionRun({
      ...recording,
      buildSteps: buildSteps.map((step, position) =>
        step.followedBy(buildSteps.slice(position + 1)),
      ),
    })
  }

  status(): ExecutionRunStatus {
    const { status } = this.recording
    if (status !== 'running') {
      return status
    }
    if (this.hasLostItsProcess()) {
      return 'suspended'
    }
    return this.isStarting() ? 'queued' : 'running'
  }

  boardColumn(): ExecutionBoardColumn {
    if (this.hasReached(YOUR_REVIEW) && !this.isBackInReview()) {
      return 'human-review'
    }
    if (this.allRounds().length > 0) {
      return 'ai-review'
    }
    return this.stops().length > 0 ? 'implementing' : 'queued'
  }

  /** The run is at the last stop, so that stop has the status of the run. */
  steps(): readonly StepTiming[] {
    const status = this.status()
    return this.stops().map((stop, position, stops) => ({
      ...stop,
      status: position === stops.length - 1 && status !== 'queued' ? status : 'completed',
    }))
  }

  /** A reviewer on GitHub can ask for changes again after the last review round. */
  verdicts(): readonly ReviewerVerdict[] {
    const { status, changesRequestedBy } = this.recording
    const verdicts =
      this.allRounds()
        .findLast((round) => round.hasReview())
        ?.verdicts() ?? []
    return verdicts.map((verdict) =>
      status === 'completed' && changesRequestedBy.includes(verdict.reviewer)
        ? { reviewer: verdict.reviewer, status: 'findings' }
        : verdict,
    )
  }

  toSummary(): ExecutionRunSummary {
    const steps = this.steps()
    const { runId, issueNumber, updatedAt, settings, pullRequest, githubChecks, worktree } =
      this.recording
    const { planApproval } = this.recording
    const waitsFor = this.waitsFor()
    const failureReason = this.failureReason()
    const activity = this.activity()
    return {
      runId,
      issueNumber,
      status: this.status(),
      boardColumn: this.boardColumn(),
      ...(pullRequest === undefined
        ? {}
        : { prNumber: pullRequest.number, prUrl: pullRequest.url }),
      totalDurationSeconds: steps.reduce((total, step) => total + step.durationSeconds, 0),
      ...(waitsFor === undefined ? {} : { waitsFor }),
      conversations: this.conversations(),
      reviewFindings: this.reviewFindings(),
      ...(activity === undefined ? {} : { activity }),
      ...(worktree === undefined ? {} : { worktree }),
      ...(failureReason === undefined ? {} : { failureReason }),
      ...(settings === undefined ? {} : { settings }),
      ...(planApproval === undefined ? {} : { planApproval }),
      steps,
      verdicts: this.verdicts(),
      ...(githubChecks === undefined ? {} : { githubChecks }),
      updatedAt,
    }
  }

  private failureReason(): string | undefined {
    return this.status() === 'failed'
      ? (this.recording.failureReason ?? 'The agents failed without a reason.')
      : undefined
  }

  private waitsFor(): RunWait | undefined {
    if (!this.hasLostItsProcess()) {
      return this.recording.waitsFor
    }
    const { runId, number } = this.recording.newestRun
    return { kind: 'stopped', replies: ['continue'], number, runId }
  }

  private conversations(): readonly AgentConversation[] {
    const { conversations } = this.recording
    const unresolved = conversations.filter((conversation) => !conversation.resolved)
    return [
      ...(this.hasLostItsProcess() ? [LOST_ITS_PROCESS] : []),
      ...unresolved,
      ...conversations.filter((conversation) => conversation.resolved).toReversed(),
    ]
  }

  private activity(): RunActivity | undefined {
    const { buildSteps, newestToolCall } = this.recording
    if (this.status() !== 'running') {
      return undefined
    }
    const inBuild = buildSteps.at(-1)
    const inRound = this.allRounds().at(-1)?.newestStep()
    const isBuilding = inBuild !== undefined && inRound?.hasStartedAfter(inBuild) !== true
    return (isBuilding ? inBuild : inRound)?.activity(newestToolCall)
  }

  /** The process records the end of its run, so a run without either was cut off. */
  private hasLostItsProcess(): boolean {
    const { status, newestRun } = this.recording
    return status === 'running' && !newestRun.hasProcess
  }

  /** A person already had the pull request, and the factory now reviews or changes it again. */
  private isBackInReview(): boolean {
    return this.recording.status !== 'completed' && this.recording.laterRounds.length > 0
  }

  /** The newest run has no step yet, so the newest step is still that of the run before it. */
  private isStarting(): boolean {
    const { laterRounds } = this.recording
    return this.stops().length === 0 || laterRounds.at(-1)?.hasStarted() === false
  }

  private allRounds(): readonly RecordedRound[] {
    return [...this.recording.rounds, ...this.recording.laterRounds]
  }

  private hasReached({ workflowSteps }: Stage): boolean {
    return this.recording.buildSteps.some((step) => step.isOneOf(workflowSteps))
  }

  private stops(): readonly Stop[] {
    return [
      ...this.stopsOf(STAGES_OF_A_BUILD),
      ...this.stopsOfRounds(),
      ...(this.isBackInReview() ? [] : this.stopsOf([YOUR_REVIEW])),
    ]
  }

  private stopsOf(stages: readonly Stage[]): readonly Stop[] {
    return stages
      .filter((stage) => this.hasReached(stage))
      .map(({ step, label, workflowSteps }) => ({
        step,
        label,
        durationSeconds: ElapsedTime.fromPeriods(
          this.recording.buildSteps
            .filter((recorded) => recorded.isOneOf(workflowSteps))
            .map((recorded) => recorded.period()),
        ).inSeconds(),
      }))
  }

  private stopsOfRounds(): readonly Stop[] {
    return this.numberedRounds().flatMap(({ round, reviewNumber }, position, rounds) => {
      const isNewest = position === rounds.length - 1
      return (isNewest ? round : round.followedByAnotherRound()).stops(reviewNumber)
    })
  }

  /** A finding that isn't fixed comes back in the next round, which then says how it ended. */
  private reviewFindings(): readonly ReviewFinding[] {
    const findings = this.numberedRounds().flatMap(({ round, reviewNumber }) =>
      round.reviewFindings(reviewNumber),
    )
    return findings.filter(
      ({ url }, position) => !findings.slice(position + 1).some((later) => later.url === url),
    )
  }

  private numberedRounds(): readonly {
    readonly round: RecordedRound
    readonly reviewNumber: number
  }[] {
    return this.allRounds().map((round, position, rounds) => ({
      round,
      reviewNumber: rounds.slice(0, position + 1).filter((each) => each.hasReview()).length,
    }))
  }
}
