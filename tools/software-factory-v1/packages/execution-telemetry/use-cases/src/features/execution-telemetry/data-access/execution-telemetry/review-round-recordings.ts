import { z } from 'zod'
import {
  RecordedReview,
  RecordedRound,
  RecordedWorkflowStep,
} from '@software-factory/execution-telemetry-domain-model'
import { parseMastraSpanLabel } from '../../../../infra/external-clients/mastra-sqlite/mastra-span'
import type { MastraSqliteClient } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-client'
import type {
  MastraStepOutputRecord,
  MastraWorkflowRunRecord,
} from '../../../../infra/external-clients/mastra-sqlite/mastra-workflow-run'

const VERDICTS_STEP = 'collect-verdicts'
const PUBLISH_STEP = 'publish-review-findings'
const FEEDBACK_STEP = 'collect-feedback'
const CHECKS_STEP = 'wait-for-github-checks'
const APPROVED_STEP = 'record-approved-responses'
const FIX_STEP = 'address-feedback'
const STEPS_OF_NO_ROUND = ['review-cycle', 'report-feedback']
const REVIEWER_STEPS = [
  'architecture-review',
  'code-review',
  'bug-scanner',
  'task-check',
  'wait-for-coderabbit',
]

const verdictsSchema = z.object({ reviewerStatuses: z.record(z.string(), z.string().min(1)) })
const ownVerdictSchema = z.object({
  verdicts: z.array(z.object({ status: z.string().min(1) })),
})
const unfinishedReviewSchema = z.object({ unfinished: z.object({ reason: z.string().min(1) }) })
const codeRabbitSchema = z.object({ coderabbitStatus: z.string().min(1) })
const reviewScopeSchema = z.object({ cyclesReview: z.boolean() })
const findingsSchema = z.object({
  pullRequestUrl: z.string(),
  findings: z.array(
    z.object({
      reviewer: z.string().min(1),
      file: z.string().min(1).nullable(),
      line: z.number().int().positive().nullable(),
      /** The first line of a long comment. Only the comments on GitHub have it. */
      headline: z.string().min(1).optional(),
      summary: z.string().min(1),
      commentId: z.number().int().positive(),
      inThread: z.boolean(),
    }),
  ),
})
const failedChecksSchema = z.object({ failedChecks: z.array(z.unknown()) })
const approvedSchema = z.object({
  responses: z.array(
    z.object({
      commentId: z.number().int().positive(),
      action: z.enum(['fix', 'reject', 'discuss']),
      /** The problem in the words of the agent that read the finding. */
      problem: z.string().min(1),
      response: z.string().min(1),
    }),
  ),
})
const resolutionsSchema = z.object({
  resolutions: z.array(
    z.object({
      commentId: z.number().int().positive(),
      outcome: z.enum(['addressed', 'partly-addressed', 'not-addressed']),
      response: z.string().min(1),
    }),
  ),
})

const STATUS_BY_OUTCOME = {
  addressed: 'fixed',
  'partly-addressed': 'partly-fixed',
  'not-addressed': 'not-fixed',
} as const

type Recording = Parameters<typeof RecordedRound.fromRecording>[0]
type Approved = z.infer<typeof approvedSchema>['responses'][number]
type Resolution = z.infer<typeof resolutionsSchema>['resolutions'][number]
type Outcome = Pick<NonNullable<Recording['findings']>[number], 'status' | 'fix'>
type RoundStart = Recording['startsWith']

/**
 * What Mastra recorded about the rounds of a review: what each one found and what was fixed.
 * @riviere-role data-access-storage
 */
export class ReviewRoundRecordings {
  constructor(private readonly client: MastraSqliteClient) {}

  /** A review cycle that only waits for the checks on GitHub has no reviewers. */
  roundOfReviewCycle(cycle: MastraWorkflowRunRecord, runLastActiveAt: string): RecordedRound {
    const { input } = this.client.readWorkflowRunState(cycle)
    const isReview = reviewScopeSchema.safeParse(input).data?.cyclesReview ?? true
    return this.roundOf(cycle, {
      startsWith: isReview ? 'ai-review' : 'github-checks',
      findingsStep: FEEDBACK_STEP,
      runLastActiveAt,
    })
  }

  roundOfReview(review: MastraWorkflowRunRecord, runLastActiveAt: string): RecordedRound {
    return this.roundOf(review, {
      startsWith: 'ai-review',
      findingsStep: PUBLISH_STEP,
      runLastActiveAt,
    })
  }

  roundOfFeedback(feedback: MastraWorkflowRunRecord, runLastActiveAt: string): RecordedRound {
    return this.roundOf(feedback, {
      startsWith: 'comments',
      findingsStep: FEEDBACK_STEP,
      runLastActiveAt,
    })
  }

  private roundOf(
    run: MastraWorkflowRunRecord,
    round: {
      readonly startsWith: RoundStart
      readonly findingsStep: string
      readonly runLastActiveAt: string
    },
  ): RecordedRound {
    const outputs = this.client.listStepOutputs(run, [
      ...REVIEWER_STEPS,
      VERDICTS_STEP,
      round.findingsStep,
      CHECKS_STEP,
      APPROVED_STEP,
      FIX_STEP,
    ])
    const resolutions = resolutionsSchema.safeParse(outputOf(outputs, FIX_STEP)).data?.resolutions
    const approved = approvedSchema.safeParse(outputOf(outputs, APPROVED_STEP)).data?.responses
    return RecordedRound.fromRecording({
      startsWith: round.startsWith,
      steps: this.client
        .listSpansOfRun('workflow_step', run.runId)
        .map((span) => ({ ...span, workflowStepName: parseMastraSpanLabel(span.name) }))
        .filter((span) => !STEPS_OF_NO_ROUND.includes(span.workflowStepName))
        .map(({ workflowStepName, startedAt, endedAt }) =>
          RecordedWorkflowStep.fromRecording({
            workflowStepName,
            startedAt,
            endedAt,
            runLastActiveAt: round.runLastActiveAt,
          }),
        ),
      reviews: reviewsIn(outputs),
      findings: findingsIn(
        outputOf(outputs, round.findingsStep),
        approved ?? [],
        resolutions ?? [],
      ),
      failedChecks: failedChecksSchema.safeParse(outputOf(outputs, CHECKS_STEP)).data?.failedChecks
        .length,
      fixed: resolutions?.filter(({ outcome }) => outcome === 'addressed').length,
    })
  }
}

function outputOf(outputs: readonly MastraStepOutputRecord[], stepName: string): unknown {
  return outputs.find((step) => step.stepName === stepName)?.output
}

/** What the reviewers found, with what the agents did about each finding. */
function findingsIn(
  output: unknown,
  approved: readonly Approved[],
  resolutions: readonly Resolution[],
): Recording['findings'] {
  const collected = findingsSchema.safeParse(output).data
  return collected?.findings.map((finding) => {
    const { reviewer, file, line, commentId, inThread } = finding
    const response = approved.find((each) => each.commentId === commentId)
    const resolution = resolutions.find((each) => each.commentId === commentId)
    const anchor = inThread ? 'discussion_r' : 'issuecomment-'
    return {
      reviewer,
      ...(file === null ? {} : { place: line === null ? file : `${file}:${String(line)}` }),
      problem: response?.problem ?? finding.headline ?? finding.summary,
      ...outcomeOf(response, resolution),
      url: `${collected.pullRequestUrl}#${anchor}${String(commentId)}`,
    }
  })
}

/** The person can approve that a finding stays as it is. The agents don't work on it then. */
function outcomeOf(response: Approved | undefined, resolution: Resolution | undefined): Outcome {
  if (resolution !== undefined) {
    return { status: STATUS_BY_OUTCOME[resolution.outcome], fix: resolution.response }
  }
  return response?.action === 'reject'
    ? { status: 'not-fixed', fix: response.response }
    : { status: 'open' }
}

/** A reviewer has its own verdict before the verdicts of all reviewers are there. */
function reviewsIn(outputs: readonly MastraStepOutputRecord[]): readonly RecordedReview[] {
  const verdicts = verdictsSchema.safeParse(outputOf(outputs, VERDICTS_STEP)).data?.reviewerStatuses
  return outputs
    .filter(({ stepName }) => REVIEWER_STEPS.includes(stepName))
    .map(({ stepName, output }) =>
      RecordedReview.fromRecording({
        workflowStepName: stepName,
        result:
          verdicts?.[stepName] ??
          ownVerdictSchema.safeParse(output).data?.verdicts.at(0)?.status ??
          codeRabbitSchema.safeParse(output).data?.coderabbitStatus,
        reasonItStopped: unfinishedReviewSchema.safeParse(output).data?.unfinished.reason,
      }),
    )
}
