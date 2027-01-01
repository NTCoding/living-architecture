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
const findingsSchema = z.object({ findings: z.array(z.unknown()) })
const failedChecksSchema = z.object({ failedChecks: z.array(z.unknown()) })
const resolutionsSchema = z.object({ resolutions: z.array(z.object({ outcome: z.string() })) })

type RoundStart = Parameters<typeof RecordedRound.fromRecording>[0]['startsWith']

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
      FIX_STEP,
    ])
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
      findings: findingsSchema.safeParse(outputOf(outputs, round.findingsStep)).data?.findings
        .length,
      failedChecks: failedChecksSchema.safeParse(outputOf(outputs, CHECKS_STEP)).data?.failedChecks
        .length,
      fixed: resolutionsSchema
        .safeParse(outputOf(outputs, FIX_STEP))
        .data?.resolutions.filter(({ outcome }) => outcome === 'addressed').length,
    })
  }
}

function outputOf(outputs: readonly MastraStepOutputRecord[], stepName: string): unknown {
  return outputs.find((step) => step.stepName === stepName)?.output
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
