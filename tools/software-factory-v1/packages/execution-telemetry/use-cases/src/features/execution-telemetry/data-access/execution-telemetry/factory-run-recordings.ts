import { z } from 'zod'
import type { RecordedRound } from '@software-factory/execution-telemetry-domain-model'
import type { GithubChecks } from '@software-factory/execution-telemetry-published-language'
import type { MastraSqliteClient } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import type {
  MastraWorkflowRunRecord,
  MastraWorkflowRunState,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-workflow-run'
import { ReviewRoundRecordings } from './review-round-recordings'

const BUILD_WORKFLOW = 'start-implementation'
const REVIEW_CYCLE_WORKFLOW = 'review-cycle'
const REVIEW_WORKFLOW = 'review-pull-request'
const FEEDBACK_WORKFLOW = 'address-pull-request-feedback'

const PULL_REQUEST_STEP = 'open-pull-request'
const GITHUB_CHECKS_STEP = 'wait-for-github-checks'
/** The steps that look at the pull request once more, at the end of a run. */
const LAST_LOOK_STEPS = ['mark-ready-for-human', 'report-feedback']

const pullRequestSchema = z
  .object({
    pullRequestNumber: z.number().int().positive(),
    pullRequestUrl: z.string().min(1),
  })
  .transform((opened) => ({ number: opened.pullRequestNumber, url: opened.pullRequestUrl }))

const worktreeSchema = z.string().regex(/\/\.factory\//)

const githubChecksSchema = z.object({
  githubChecks: z.enum(['passed', 'left-out']).nullable(),
  failedChecks: z.array(z.object({ name: z.string().min(1), url: z.string() })),
})

const lastLookSchema = z.object({ changesRequestedBy: z.array(z.string()) })

/** @riviere-role data-access-model */
export type OpenedPullRequest = z.infer<typeof pullRequestSchema>

/**
 * @riviere-role data-access-storage
 * What Mastra recorded about the runs of `pnpm factory`. This is the place that knows the names of
 * its workflows and their steps.
 */
export class FactoryRunRecordings {
  private readonly rounds: ReviewRoundRecordings

  constructor(private readonly client: MastraSqliteClient) {
    this.rounds = new ReviewRoundRecordings(client)
  }

  /**
   * The runs that build an issue, with the newest one first. A review inside a run also counts as
   * an update of that run.
   */
  listBuilds(): readonly MastraWorkflowRunRecord[] {
    const reviewCycles = this.client.listWorkflowRuns(REVIEW_CYCLE_WORKFLOW)
    return this.client.listWorkflowRuns(BUILD_WORKFLOW).map((build) => ({
      ...build,
      updatedAt: insideOf(build, reviewCycles)
        .map((reviewCycle) => reviewCycle.updatedAt)
        .reduce((latest, updatedAt) => (updatedAt > latest ? updatedAt : latest), build.updatedAt),
    }))
  }

  /** The runs that review a pull request or address the feedback on one. */
  listPullRequestRuns(): readonly MastraWorkflowRunRecord[] {
    return [REVIEW_WORKFLOW, FEEDBACK_WORKFLOW].flatMap((workflowName) =>
      this.client.listWorkflowRuns(workflowName),
    )
  }

  /** A run that failed in a review has the reason of that review. */
  stateOf(run: MastraWorkflowRunRecord): MastraWorkflowRunState {
    const state = this.client.readWorkflowRunState(run)
    if (state.status !== 'failed') {
      return state
    }
    const failedReview = this.reviewCyclesOf(run)
      .map((reviewCycle) => this.client.readWorkflowRunState(reviewCycle))
      .find((reviewState) => reviewState.status === 'failed')
    return { ...state, errorMessage: failedReview?.errorMessage ?? state.errorMessage }
  }

  pullRequestOf(build: MastraWorkflowRunRecord): OpenedPullRequest | undefined {
    const [opened] = this.client.listStepOutputs(build, [PULL_REQUEST_STEP])
    return pullRequestSchema.safeParse(opened?.output).data
  }

  /** The rounds in the run, with the oldest one first. */
  roundsOf(run: MastraWorkflowRunRecord, lastActiveAt: string): readonly RecordedRound[] {
    return [
      ...this.ownRoundOf(run, lastActiveAt),
      ...this.reviewCyclesOf(run)
        .toReversed()
        .map((cycle) => this.rounds.roundOfReviewCycle(cycle, lastActiveAt)),
    ]
  }

  /** A run that builds an issue has only the rounds of its review cycles. */
  private ownRoundOf(run: MastraWorkflowRunRecord, lastActiveAt: string): readonly RecordedRound[] {
    switch (run.workflowName) {
      case REVIEW_WORKFLOW:
        return [this.rounds.roundOfReview(run, lastActiveAt)]
      case FEEDBACK_WORKFLOW:
        return [this.rounds.roundOfFeedback(run, lastActiveAt)]
      default:
        return []
    }
  }

  /** The folder that the agents work in, seen from the folder of the repository. */
  worktreeOf(run: MastraWorkflowRunRecord): string | undefined {
    const worktree = worktreeSchema.safeParse(
      this.client.readNewestOutputField(run, 'worktreePath'),
    ).data
    return worktree?.slice(worktree.lastIndexOf('.factory/'))
  }

  /** What the run saw of the checks on GitHub, or undefined when it didn't look yet. */
  githubChecksOf(run: MastraWorkflowRunRecord): GithubChecks | undefined {
    const [cycle] = this.reviewCyclesOf(run)
    const [step] =
      cycle === undefined ? [] : this.client.listStepOutputs(cycle, [GITHUB_CHECKS_STEP])
    if (step === undefined) {
      return undefined
    }
    const seen = githubChecksSchema.safeParse(step.output).data
    return seen === undefined
      ? { status: 'waiting', failed: [] }
      : { status: seen.githubChecks ?? 'failed', failed: seen.failedChecks }
  }

  /** Who asked for changes on GitHub at the end of the run, or undefined when it didn't look. */
  changesRequestedBy(run: MastraWorkflowRunRecord): readonly string[] | undefined {
    return this.client
      .listStepOutputs(run, LAST_LOOK_STEPS)
      .map(({ output }) => lastLookSchema.safeParse(output).data?.changesRequestedBy)
      .find((reviewers) => reviewers !== undefined)
  }

  /** With the newest one first. */
  reviewCyclesOf(run: MastraWorkflowRunRecord): readonly MastraWorkflowRunRecord[] {
    return insideOf(run, this.client.listWorkflowRuns(REVIEW_CYCLE_WORKFLOW))
  }
}

function insideOf(
  run: MastraWorkflowRunRecord,
  reviewCycles: readonly MastraWorkflowRunRecord[],
): readonly MastraWorkflowRunRecord[] {
  return reviewCycles.filter((reviewCycle) => reviewCycle.runId.startsWith(`${run.runId}-review-`))
}
