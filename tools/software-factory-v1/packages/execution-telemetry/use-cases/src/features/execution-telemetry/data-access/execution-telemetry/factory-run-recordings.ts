import { z } from 'zod'
import { RecordedReview } from '@software-factory/execution-telemetry-domain-model'
import type { GithubChecks } from '@software-factory/execution-telemetry-published-language'
import type { MastraSqliteClient } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import type {
  MastraWorkflowRunRecord,
  MastraWorkflowRunState,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-workflow-run'

const BUILD_WORKFLOW = 'start-implementation'
const REVIEW_CYCLE_WORKFLOW = 'review-cycle'
const REVIEW_WORKFLOW = 'review-pull-request'
const FEEDBACK_WORKFLOW = 'address-pull-request-feedback'

const PULL_REQUEST_STEP = 'open-pull-request'
const VERDICTS_STEP = 'collect-verdicts'
const GITHUB_CHECKS_STEP = 'wait-for-github-checks'
const REVIEWER_STEPS = [
  'architecture-review',
  'code-review',
  'bug-scanner',
  'task-check',
  'wait-for-coderabbit',
] as const

const pullRequestSchema = z
  .object({
    pullRequestNumber: z.number().int().positive(),
    pullRequestUrl: z.string().min(1),
  })
  .transform((opened) => ({ number: opened.pullRequestNumber, url: opened.pullRequestUrl }))

const verdictsSchema = z.object({ reviewerStatuses: z.record(z.string(), z.string().min(1)) })

const unfinishedReviewSchema = z.object({ unfinished: z.object({ reason: z.string().min(1) }) })

const codeRabbitSchema = z.object({ coderabbitStatus: z.string().min(1) })

const githubChecksSchema = z.object({
  githubChecks: z.enum(['passed', 'left-out']).nullable(),
  failedChecks: z.array(z.object({ name: z.string().min(1), url: z.string() })),
})

/** @riviere-role data-access-model */
export type OpenedPullRequest = z.infer<typeof pullRequestSchema>

/**
 * @riviere-role data-access-storage
 * What Mastra recorded about the runs of `pnpm factory`. This is the place that knows the names of
 * its workflows and their steps.
 */
export class FactoryRunRecordings {
  constructor(private readonly client: MastraSqliteClient) {}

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

  /** The reviewers of the newest review in the run. A run that addresses feedback has none. */
  reviewsOf(run: MastraWorkflowRunRecord): readonly RecordedReview[] {
    if (run.workflowName === FEEDBACK_WORKFLOW) {
      return []
    }
    const review = run.workflowName === REVIEW_WORKFLOW ? run : this.reviewCyclesOf(run).at(0)
    if (review === undefined) {
      return []
    }
    const steps = this.client.listStepOutputs(review, [...REVIEWER_STEPS, VERDICTS_STEP])
    const verdicts = verdictsSchema.safeParse(
      steps.find((step) => step.stepName === VERDICTS_STEP)?.output,
    ).data?.reviewerStatuses
    return steps
      .filter((step) => step.stepName !== VERDICTS_STEP)
      .map(({ stepName, output }) =>
        RecordedReview.fromRecording({
          workflowStepName: stepName,
          result: verdicts?.[stepName] ?? codeRabbitSchema.safeParse(output).data?.coderabbitStatus,
          reasonItStopped: unfinishedReviewSchema.safeParse(output).data?.unfinished.reason,
        }),
      )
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

  private reviewCyclesOf(run: MastraWorkflowRunRecord): readonly MastraWorkflowRunRecord[] {
    return insideOf(run, this.client.listWorkflowRuns(REVIEW_CYCLE_WORKFLOW))
  }
}

function insideOf(
  run: MastraWorkflowRunRecord,
  reviewCycles: readonly MastraWorkflowRunRecord[],
): readonly MastraWorkflowRunRecord[] {
  return reviewCycles.filter((reviewCycle) => reviewCycle.runId.startsWith(`${run.runId}-review-`))
}
