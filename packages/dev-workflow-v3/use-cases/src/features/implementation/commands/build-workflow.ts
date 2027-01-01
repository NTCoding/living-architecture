import { z } from 'zod'
import type { Workflow } from '@mastra/core/workflows'
import {
  FeedbackResponses,
  PersonReply,
  PersonRequest,
  PullRequestDraft,
  ReviewCycleLimit,
  Reviewer,
  Reviewers,
  RunId,
  SoftwareFactoryWorkflow,
  ThinkingLevel,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { AdaptWorkflow } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/adapt-workflow'
import type { AddressFeedbackInput, AddressFeedbackResult } from './address-feedback'
import type { AnswerFeedbackInput, AnswerFeedbackResult } from './answer-feedback'
import type { AnswerPersonInput, AnswerPersonResult } from './answer-person'
import type { CheckWorkCommittedInput, CheckWorkCommittedResult } from './check-work-committed'
import type { CloseReviewCycleInput, CloseReviewCycleResult } from './close-review-cycle'
import type { CollectFeedbackInput, CollectFeedbackResult } from './collect-feedback'
import type { DraftPlanInput, DraftPlanResult } from './draft-plan'
import type { DraftPullRequestInput, DraftPullRequestResult } from './draft-pull-request'
import type { ImplementPlanInput, ImplementPlanResult, PersonAnswer } from './implement-plan'
import type {
  OpenPullRequestForReviewInput,
  OpenPullRequestForReviewResult,
} from './open-pull-request-for-review'
import type { OpenPullRequestInput, OpenPullRequestResult } from './open-pull-request'
import type { PrepareBranchInput, PrepareBranchResult } from './prepare-branch'
import type { ProposeResponsesInput, ProposeResponsesResult } from './propose-responses'
import type {
  PublishReviewFindingsInput,
  PublishReviewFindingsResult,
} from './publish-review-findings'
import type { PublishFailedChecksInput, PublishFailedChecksResult } from './publish-failed-checks'
import type { PublishPlanInput, PublishPlanResult } from './publish-plan'
import type { ReadPullRequestDiffInput, ReadPullRequestDiffResult } from './read-pull-request-diff'
import type {
  RecordApprovedResponsesInput,
  RecordApprovedResponsesResult,
} from './record-approved-responses'
import type { ReportReviewInput, ReportReviewResult } from './report-review'
import type { ReviewChangeInput, ReviewChangeResult } from './review-change'
import type { StartReviewInput, StartReviewResult } from './start-review'
import type { WaitForCodeRabbitInput, WaitForCodeRabbitResult } from './wait-for-code-rabbit'
import type { WaitForGithubChecksInput, WaitForGithubChecksResult } from './wait-for-github-checks'

const reviewedFindingSchema = z.object({
  file: z.string().nullable(),
  line: z.number().int().min(1).nullable(),
  rule: z.string().nullable(),
  summary: z.string(),
})

const foundByReviewerSchema = reviewedFindingSchema.extend({ reviewer: z.string() })

/** A piece of feedback that is on GitHub, whoever wrote it. */
const feedbackItemSchema = foundByReviewerSchema.extend({
  source: z.enum(['agent', 'coderabbit', 'person', 'bot', 'outsider']),
  headline: z.string(),
  commentId: z.number().int().min(1),
  threadId: z.string().nullable(),
  url: z.string(),
  inThread: z.boolean(),
  agreed: z.string().nullable().default(null),
})

const resolutionSchema = z.object({
  commentId: z.number().int().min(1),
  outcome: z.enum(['addressed', 'partly-addressed', 'not-addressed']),
  response: z.string().min(1),
})

const cycleVerdictSchema = z.object({
  reviewer: z.string(),
  status: z.string(),
  findings: z.array(reviewedFindingSchema),
})

const unfinishedReviewSchema = z.object({
  reviewer: z.string(),
  reason: z.string(),
  changedWorktree: z.boolean(),
})

const thinkingSchema = z.string().transform((level) => ThinkingLevel.parse(level).value())

const linkedIssueSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string(),
})

const runStateSchema = z.object({
  issueNumber: z.number().int().positive(),
  attempt: z.number().int().positive().default(1),
  model: z.string(),
  observerModel: z.string().default(''),
  thinking: thinkingSchema,
  reviewers: z.array(z.string()),
  worktreesDirectory: z.string(),
  /** Whether the run waits for a person to approve the plan. */
  planApproval: z.boolean().default(true),
  /** Whether the run waits for a person to approve the responses to feedback. */
  fixApproval: z.boolean().default(true),
  /** What the agents raised and a person resolved, oldest first. */
  conversations: z.array(z.unknown()).default([]),
  issueTitle: z.string().default(''),
  issueBody: z.string().default(''),
  worktreePath: z.string().default(''),
  branch: z.string().default(''),
  planMarkdown: z.string().default(''),
  planSummary: z.string().default(''),
  planUrl: z.string().default(''),
  planItems: z.array(z.object({ name: z.string(), description: z.string() })).default([]),
  scopeChanges: z.array(z.string()).default([]),
  approvedScopeChanges: z.array(z.string()).default([]),
  decisions: z.array(z.string()).default([]),
  changedFiles: z.array(z.string()).default([]),
  commitSha: z.string().default(''),
  pullRequestTitle: z.string().default(''),
  pullRequestBody: z.string().default(''),
  /** Null until the pull request is open. */
  pullRequestNumber: z.number().int().positive().nullable().default(null),
  pullRequestUrl: z.string().default(''),
})

const reviewStateSchema = z.object({
  runId: z.string(),
  /** The issue or the pull request that the agents remember their work under. */
  subject: z.string(),
  model: z.string(),
  observerModel: z.string().default(''),
  thinking: thinkingSchema,
  reviewers: z.array(z.string()),
  /** Whether the run waits for a person to approve the responses to feedback. */
  fixApproval: z.boolean().default(true),
  /** What the agents raised and a person resolved, oldest first. */
  conversations: z.array(z.unknown()).default([]),
  /** Whether the cycle reviews the change too, or only handles the checks on GitHub. */
  cyclesReview: z.boolean().default(true),
  worktreesDirectory: z.string().default(''),
  linkedIssues: z.array(linkedIssueSchema).default([]),
  decisions: z.array(z.string()).default([]),
  pullRequestNumber: z.number().int().positive(),
  pullRequestTitle: z.string().default(''),
  pullRequestBody: z.string().default(''),
  pullRequestUrl: z.string().default(''),
  worktreePath: z.string().default(''),
  branch: z.string().default(''),
  /** Whether an outsider wrote the change, so nobody may follow an instruction in it. */
  isFromFork: z.boolean().default(false),
  /** The commit where the branch left the branch that it merges into. */
  mergeBase: z.string().default(''),
  cycleNumber: z.number().int().positive().default(1),
  feedbackCycleNumber: z.number().int().positive().default(1),
  reviewerStatuses: z.record(z.string(), z.string()).default({}),
  cycleVerdicts: z.array(cycleVerdictSchema).default([]),
  /** The reviewers that stopped without a verdict in this cycle. */
  unfinishedReviews: z.array(unfinishedReviewSchema).default([]),
  found: z.array(foundByReviewerSchema).default([]),
  findings: z.array(feedbackItemSchema).default([]),
  /** The responses that a person approved in this cycle. */
  responses: z.array(z.unknown()).default([]),
  resolutions: z.array(resolutionSchema).default([]),
  commitSha: z.string().default(''),
  /** The commit that the reviewers saw in the cycle before, or empty in the first cycle. */
  reviewedSha: z.string().default(''),
  changedFiles: z.array(z.string()).default([]),
  approved: z.boolean().default(false),
  coderabbitStatus: z
    .enum(['reviewed', 'rate-limited', 'skipped', 'not-reviewed'])
    .default('not-reviewed'),
  /** Why CodeRabbit didn't review, in its own words, or null when it gave no reason. */
  coderabbitReason: z.string().nullable().default(null),
  /** The commit whose checks on GitHub passed, or that a person accepted without them. */
  checkedSha: z.string().default(''),
  /** The commit whose failed checks the agents already worked on. */
  failedSha: z.string().default(''),
  /** Null until GitHub has finished the checks of a commit. */
  githubChecks: z.enum(['passed', 'left-out']).nullable().default(null),
  /** The checks that failed on the commit that GitHub checked last. */
  failedChecks: z.array(z.object({ name: z.string(), url: z.string() })).default([]),
  limitReached: z.boolean().default(false),
  openThreads: z.array(z.string()).default([]),
  changesRequestedBy: z.array(z.string()).default([]),
  readyForHuman: z.boolean().default(false),
})

const reviewOutcomeSchema = z.object({
  state: reviewStateSchema,
  verdicts: z.array(cycleVerdictSchema),
  findings: z.array(reviewedFindingSchema),
  unfinished: unfinishedReviewSchema.nullable(),
})

const reviewOutcomesSchema = z.object({
  'architecture-review': reviewOutcomeSchema,
  'code-review': reviewOutcomeSchema,
  'bug-scanner': reviewOutcomeSchema,
  'task-check': reviewOutcomeSchema,
})

const answerTaskSchema = z.object({
  state: reviewStateSchema,
  answer: z.object({ item: feedbackItemSchema, resolution: resolutionSchema }).nullable(),
})

/** Mastra writes a wait down as JSON, so the domain reads the request and the reply back itself. */
const personRequestSchema = z.object({ kind: z.string() }).passthrough()

const personReplySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('approve') }),
  z.object({
    kind: z.literal('answer'),
    answer: z.string(),
    conversation: z.number().nullable().optional(),
  }),
  z.object({ kind: z.literal('continue') }),
  z.object({ kind: z.literal('skip') }),
])

/**
 * A step that makes one call to GitHub, git or a model that only reads may be tried again: the
 * call is flaky, not the work. A step that posts more than once cannot, because a second try would
 * post everything twice.
 */
const RETRIES_AT_A_REMOTE_CALL = 3

const ROUTINE = { suspendSchema: null, resumeSchema: null, retries: null, scoreWith: null }

/** A step that reads the run state, hands the run state on, and asks for nothing unusual. */
const OVER_THE_RUN = { inputSchema: runStateSchema, outputSchema: runStateSchema, ...ROUTINE }

/** A step that may wait for a person before it hands its state on. */
const WAITING_FOR_A_PERSON = {
  suspendSchema: personRequestSchema,
  resumeSchema: personReplySchema,
}

/** A step that reads the review state, hands the review state on, and asks for nothing unusual. */
const OVER_THE_REVIEW = {
  inputSchema: reviewStateSchema,
  outputSchema: reviewStateSchema,
  ...ROUTINE,
}

type RunState = z.infer<typeof runStateSchema>

type ReviewState = z.infer<typeof reviewStateSchema>

type WorkflowStepDefinition = Parameters<AdaptWorkflow<Workflow>>[0]['steps'][number]

type StepBehaviour = Parameters<WorkflowStepDefinition['run']>[0]

/** @riviere-role command-use-case-input */
export interface BuildWorkflowInput {
  readonly loadIssue: (issueNumber: number) => Promise<{
    readonly title: string
    readonly body: string
  }>
  readonly prepareBranch: (request: PrepareBranchInput) => Promise<PrepareBranchResult>
  readonly openPullRequestForReview: (
    request: OpenPullRequestForReviewInput,
  ) => Promise<OpenPullRequestForReviewResult>
  readonly openPullRequestBranch: (
    request: OpenPullRequestForReviewInput,
  ) => Promise<OpenPullRequestForReviewResult>
  readonly installDependencies: (request: { readonly worktreePath: string }) => Promise<void>
  readonly readRepoGuidance: (workspacePath: string) => string
  readonly draftPlan: (request: DraftPlanInput) => Promise<DraftPlanResult>
  readonly implementPlan: (request: ImplementPlanInput) => Promise<ImplementPlanResult>
  readonly draftPullRequest: (request: DraftPullRequestInput) => Promise<DraftPullRequestResult>
  readonly reviewChange: (request: ReviewChangeInput) => Promise<ReviewChangeResult>
  readonly proposeResponses: (request: ProposeResponsesInput) => Promise<ProposeResponsesResult>
  readonly addressFeedback: (request: AddressFeedbackInput) => Promise<AddressFeedbackResult>
  readonly checkWorkCommitted: (
    request: CheckWorkCommittedInput,
  ) => Promise<CheckWorkCommittedResult>
  readonly pushBranch: (request: {
    readonly worktreePath: string
    readonly branch: string
  }) => Promise<void>
  /** Rejects when the branch on GitHub doesn't contain the commit. */
  readonly requireCommitOnGithub: (request: {
    readonly worktreePath: string
    readonly branch: string
    readonly commitSha: string
  }) => Promise<void>
  readonly openPullRequest: (request: OpenPullRequestInput) => Promise<OpenPullRequestResult>
  readonly commentOnIssue: (request: {
    readonly issueNumber: number
    readonly body: string
  }) => Promise<unknown>
  readonly commentOnPullRequest: (request: {
    readonly pullRequestNumber: number
    readonly body: string
  }) => Promise<unknown>
  readonly publishPlan: (request: PublishPlanInput) => Promise<PublishPlanResult>
  readonly recordApprovedResponses: (
    request: RecordApprovedResponsesInput,
  ) => Promise<RecordApprovedResponsesResult>
  readonly answerFeedback: (request: AnswerFeedbackInput) => Promise<AnswerFeedbackResult>
  readonly answerPerson: (request: AnswerPersonInput) => Promise<AnswerPersonResult>
  readonly startReview: (request: StartReviewInput) => Promise<StartReviewResult>
  readonly reportReview: (request: ReportReviewInput) => Promise<ReportReviewResult>
  /** Finds where the branch left its base branch. Null stands for the default branch. */
  readonly findMergeBase: (request: {
    readonly worktreePath: string
    readonly commitSha: string
    readonly baseBranch: string | null
  }) => Promise<string>
  readonly readPullRequestDiff: (
    request: ReadPullRequestDiffInput,
  ) => Promise<ReadPullRequestDiffResult>
  readonly closeReviewCycle: (request: CloseReviewCycleInput) => Promise<CloseReviewCycleResult>
  readonly publishReviewFindings: (
    request: PublishReviewFindingsInput,
  ) => Promise<PublishReviewFindingsResult>
  readonly waitForCodeRabbit: (request: WaitForCodeRabbitInput) => Promise<WaitForCodeRabbitResult>
  readonly waitForGithubChecks: (
    request: WaitForGithubChecksInput,
  ) => Promise<WaitForGithubChecksResult>
  readonly publishFailedChecks: (
    request: PublishFailedChecksInput,
  ) => Promise<PublishFailedChecksResult>
  /** Brings the worktree to the commits that a person pushed to the branch. */
  readonly pullBranch: (request: {
    readonly worktreePath: string
    readonly branch: string
  }) => Promise<void>
  readonly collectFeedback: (request: CollectFeedbackInput) => Promise<CollectFeedbackResult>
  readonly resolveReviewThread: (request: { readonly threadId: string }) => Promise<void>
  readonly recordRunOutcome: (outcome: {
    readonly workflowId: string
    readonly runId: string
    readonly status: string
    readonly message: string
  }) => Promise<void>
  readonly adaptWorkflow: AdaptWorkflow<Workflow>
}

/** @riviere-role command-use-case-result */
export interface BuildWorkflowResult {
  readonly startImplementation: Workflow
  readonly reviewCycle: Workflow
  readonly reviewPullRequest: Workflow
  readonly addressPullRequestFeedback: Workflow
}

/** @riviere-role command-use-case */
export class BuildWorkflow {
  async execute(input: BuildWorkflowInput): Promise<BuildWorkflowResult> {
    const workflow = SoftwareFactoryWorkflow.singleton()
    const onOutcome = async (outcome: {
      readonly workflowId: string
      readonly runId: string
      readonly status: string
    }): Promise<void> => {
      // `onFailure` records a failed run with its reason.
      if (outcome.status !== 'failed') await input.recordRunOutcome({ ...outcome, message: '' })
    }
    const startImplementation = await input.adaptWorkflow({
      plan: workflow.startImplementation(),
      loopUntil: (state) => reviewIsComplete(reviewStateSchema.parse(state)),
      onFailure: (failure) => sayTheRunFailed(input, failure),
      onOutcome,
      steps: startImplementationSteps(input),
    })
    const reviewCycle = await input.adaptWorkflow({
      plan: workflow.reviewCycle(),
      loopUntil: null,
      onFailure: null,
      onOutcome: null,
      steps: [
        ...reviewSteps(input),
        codeRabbitStep(input),
        githubChecksStep(input),
        ...feedbackSteps(input),
      ],
    })
    const onFailure = async (failure: {
      readonly workflowId: string
      readonly runId: string
      readonly message: string
    }): Promise<void> =>
      await input.recordRunOutcome({
        workflowId: failure.workflowId,
        runId: failure.runId,
        message: failure.message,
        status: 'failed',
      })
    const reviewPullRequest = await input.adaptWorkflow({
      plan: workflow.reviewPullRequest(),
      loopUntil: null,
      onFailure,
      onOutcome,
      steps: [openReviewStep(input), ...reviewSteps(input), reportReviewStep(input)],
    })
    const addressPullRequestFeedback = await input.adaptWorkflow({
      plan: workflow.addressPullRequestFeedback(),
      loopUntil: (state) => reviewIsComplete(reviewStateSchema.parse(state)),
      onFailure,
      onOutcome,
      steps: [
        openBranchStep(input),
        ...feedbackSteps(input),
        reviewCycleStep({ cyclesReview: false }),
        reportFeedbackStep(input),
      ],
    })
    return {
      startImplementation: startImplementation.built,
      reviewCycle: reviewCycle.built,
      reviewPullRequest: reviewPullRequest.built,
      addressPullRequestFeedback: addressPullRequestFeedback.built,
    }
  }
}

/** The reason can contain private details, such as an account at the model provider. */
async function sayTheRunFailed(
  input: BuildWorkflowInput,
  failure: { readonly workflowId: string; readonly runId: string; readonly message: string } & {
    readonly startedWith: unknown
  },
): Promise<void> {
  const { startedWith, ...stopped } = failure
  await input.recordRunOutcome({ ...stopped, status: 'failed' })
  await input.commentOnIssue({
    issueNumber: runStateSchema.parse(startedWith).issueNumber,
    body: `[dev-workflow-v3] The run ${failure.runId} stopped. The page of the run in the Software Factory shows the reason.\n\nNothing was merged. Fix the cause. Then start again on the same issue. A new start is a new attempt on a new branch. The work of this attempt stays in its own worktree.`,
  })
}

/** One more cycle, as a run of its own. */
function reviewCycleStep(scope: Pick<ReviewState, 'cyclesReview'>): WorkflowStepDefinition {
  return {
    id: 'review-cycle',
    ...OVER_THE_REVIEW,
    ...WAITING_FOR_A_PERSON,
    run: async ({ data, resumeData, suspend, workflow }) => {
      const before = reviewStateSchema.parse(data)
      const canReview = !ReviewCycleLimit.singleton().isPassed(before.cycleNumber)
      const state = { ...before, cyclesReview: scope.cyclesReview && canReview }
      const runId = RunId.parse(state.runId).ofReviewCycle(state.cycleNumber)
      const cycle =
        resumeData === undefined
          ? await workflow('review-cycle').start({ runId, input: state })
          : await workflow('review-cycle').resume({ runId, resumeData })
      switch (cycle.kind) {
        case 'finished':
          return reviewStateSchema.parse(cycle.result)
        case 'suspended':
          return await suspend(cycle.payload)
        case 'stopped':
          throw new ReviewCycleFailed(state.cycleNumber, cycle.reason)
      }
    },
  }
}

function startImplementationSteps(input: BuildWorkflowInput): readonly WorkflowStepDefinition[] {
  return [
    {
      id: 'load-issue',
      ...OVER_THE_RUN,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        const issue = await input.loadIssue(state.issueNumber)
        return { ...state, issueTitle: issue.title, issueBody: issue.body }
      },
    },
    {
      id: 'prepare-branch',
      ...OVER_THE_RUN,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        const prepared = await input.prepareBranch({
          issueNumber: state.issueNumber,
          issueTitle: state.issueTitle,
          worktreesDirectory: state.worktreesDirectory,
          attempt: state.attempt,
        })
        return { ...state, ...prepared }
      },
    },
    {
      id: 'install-dependencies',
      ...OVER_THE_RUN,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        input.readRepoGuidance(state.worktreePath)
        await input.installDependencies({ worktreePath: state.worktreePath })
        return state
      },
    },
    {
      id: 'draft-plan',
      ...OVER_THE_RUN,
      ...WAITING_FOR_A_PERSON,
      scoreWith: scorePlan,
      run: async (behaviour) => {
        const state = runStateSchema.parse(behaviour.data)
        const heard = await hear(input, talkAboutRun(state), behaviour)
        if (heard.kind === 'waits') return await behaviour.suspend(heard.request.toJSON())
        const { outcome: plan } = await input.draftPlan(
          planInputOf(state, heard.kind === 'nothing' ? null : { plan: null, words: heard.words }),
        )
        if (plan.kind === 'waiting') {
          return await behaviour.suspend(waitAgain(plan.request, heard, {}))
        }
        return {
          ...state,
          ...settledWith(state, heard),
          planItems: plan.items,
          planMarkdown: plan.markdown,
          planSummary: plan.summary,
          scopeChanges: plan.scopeChanges,
        }
      },
    },
    {
      id: 'publish-plan',
      ...OVER_THE_RUN,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => await publishPlan(input, runStateSchema.parse(data)),
    },
    {
      id: 'wait-for-plan-approval',
      ...OVER_THE_RUN,
      ...WAITING_FOR_A_PERSON,
      run: async (behaviour) => {
        const state = runStateSchema.parse(behaviour.data)
        const heard = await hear(input, talkAboutRun(state), behaviour)
        switch (heard.kind) {
          case 'nothing':
            return state.planApproval
              ? await behaviour.suspend(planRequestOf(state, false).toJSON())
              : state
          case 'waits':
            return await behaviour.suspend(heard.request.toJSON())
          case 'settled':
            return await decideOnPlan(input, state, heard, behaviour)
        }
      },
    },
    {
      id: 'implement',
      ...OVER_THE_RUN,
      ...WAITING_FOR_A_PERSON,
      run: async (behaviour) => {
        const state = runStateSchema.parse(behaviour.data)
        const heard = await hear(input, talkAboutRun(state), behaviour)
        if (heard.kind === 'waits') return await behaviour.suspend(heard.request.toJSON())
        const { outcome: implementation } = await input.implementPlan({
          model: state.model,
          thinking: state.thinking,
          worktreePath: state.worktreePath,
          issueNumber: state.issueNumber,
          plan: state.planMarkdown,
          answer: answerFrom(heard, clarifiedIn(state)),
        })
        if (implementation.kind === 'waiting') {
          return await behaviour.suspend(waitAgain(implementation.request, heard, {}))
        }
        return {
          ...state,
          ...settledWith(state, heard),
          commitSha: implementation.commitSha,
          changedFiles: implementation.changedFiles,
        }
      },
    },
    {
      id: 'push-branch',
      ...OVER_THE_RUN,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        await input.pushBranch({ worktreePath: state.worktreePath, branch: state.branch })
        await input.requireCommitOnGithub(state)
        return state
      },
    },
    {
      id: 'draft-pull-request',
      ...OVER_THE_RUN,
      retries: RETRIES_AT_A_REMOTE_CALL,
      scoreWith: scorePullRequest,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        const draft = await input.draftPullRequest({
          model: state.model,
          thinking: state.thinking,
          worktreePath: state.worktreePath,
          issueNumber: state.issueNumber,
          issueTitle: state.issueTitle,
          issueBody: state.issueBody,
          changedFiles: state.changedFiles,
          commitSha: state.commitSha,
          scopeChanges: state.approvedScopeChanges,
        })
        return { ...state, pullRequestTitle: draft.title, pullRequestBody: draft.body }
      },
    },
    {
      id: 'open-pull-request',
      ...OVER_THE_RUN,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        const opened = await input.openPullRequest({
          worktreePath: state.worktreePath,
          branch: state.branch,
          title: state.pullRequestTitle,
          description: state.pullRequestBody,
        })
        return { ...state, pullRequestNumber: opened.number, pullRequestUrl: opened.url }
      },
    },
    {
      id: 'open-review-cycle',
      inputSchema: runStateSchema,
      outputSchema: reviewStateSchema,
      ...ROUTINE,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = runStateSchema.parse(data)
        const run = RunId.fromAttempt('issue', state.issueNumber, state.attempt)
        return reviewStateSchema.parse({
          ...state,
          runId: run.value(),
          subject: run.subject(),
          linkedIssues: [
            { number: state.issueNumber, title: state.issueTitle, body: state.issueBody },
          ],
          mergeBase: await input.findMergeBase({
            worktreePath: state.worktreePath,
            commitSha: state.commitSha,
            baseBranch: null,
          }),
          decisions: state.planApproval
            ? state.decisions
            : [`The plan that nobody approved:\n${state.planMarkdown}`, ...state.decisions],
        })
      },
    },
    reviewCycleStep({ cyclesReview: true }),
    {
      id: 'mark-ready-for-human',
      ...OVER_THE_REVIEW,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = await withOpenFeedback(input, reviewStateSchema.parse(data))
        await input.reportReview({ kind: 'ready', ...state })
        return { ...state, readyForHuman: true }
      },
    },
  ]
}

function planInputOf(state: RunState, revision: DraftPlanInput['revision']): DraftPlanInput {
  return {
    model: state.model,
    thinking: state.thinking,
    worktreePath: state.worktreePath,
    issueNumber: state.issueNumber,
    issueTitle: state.issueTitle,
    issueBody: state.issueBody,
    revision,
  }
}

type Payload = Readonly<Record<string, unknown>>

function planRequestOf(state: RunState, isChanged: boolean): PersonRequest {
  return PersonRequest.fromPlan({
    plan: state.planMarkdown,
    summary: state.planSummary,
    url: state.planUrl,
    scopeChanges: state.scopeChanges,
    isChanged,
  })
}

/** Carries on with an approved plan, or writes the plan again and asks again. */
async function decideOnPlan(
  input: BuildWorkflowInput,
  state: RunState,
  heard: Settled,
  behaviour: StepBehaviour,
): Promise<unknown> {
  const { request, words } = heard
  if (heard.reply.kind() === 'approve') {
    return {
      ...state,
      ...settledWith(state, heard),
      planMarkdown: request.plan(),
      approvedScopeChanges: request.scopeChanges(),
      decisions: [...state.decisions, ...request.settledByApproval()],
    }
  }
  const shown = request.plan()
  const { outcome: plan } = await input.draftPlan(planInputOf(state, { plan: shown, words }))
  if (plan.kind === 'waiting') {
    return await behaviour.suspend(waitAgain(plan.request, heard, { plan: shown }))
  }
  const revised = await publishPlan(input, {
    ...state,
    planMarkdown: plan.markdown,
    planSummary: plan.summary,
    scopeChanges: [...plan.scopeChanges],
  })
  return await behaviour.suspend(planRequestOf(revised, true).after(request, {}).toJSON())
}

async function publishPlan(input: BuildWorkflowInput, state: RunState): Promise<RunState> {
  const { url } = await input.publishPlan({
    issueNumber: state.issueNumber,
    plan: state.planMarkdown,
    scopeChanges: state.scopeChanges,
    waitsForApproval: state.planApproval,
  })
  return { ...state, planUrl: url }
}

function reviewSteps(input: BuildWorkflowInput): readonly WorkflowStepDefinition[] {
  return [
    reviewStep(input, 'architecture-review'),
    reviewStep(input, 'code-review'),
    reviewStep(input, 'bug-scanner'),
    reviewStep(input, 'task-check'),
    {
      id: 'collect-verdicts',
      inputSchema: reviewOutcomesSchema,
      outputSchema: reviewStateSchema,
      ...ROUTINE,
      run: async ({ data }) => {
        const outcomes = reviewOutcomesSchema.parse(data)
        const state = reviewedState(outcomes)
        if (!state.cyclesReview) return outcomes['architecture-review'].state
        const closed = await input.closeReviewCycle({
          cycleNumber: state.cycleNumber,
          statuses: state.reviewerStatuses,
          verdicts: state.cycleVerdicts,
          unfinished: state.unfinishedReviews.map(({ reviewer }) => reviewer),
        })
        return {
          ...state,
          reviewerStatuses: closed.statuses,
          approved: state.found.length === 0 && state.unfinishedReviews.length === 0,
          limitReached: closed.limitReached,
        }
      },
    },
    {
      id: 'publish-review-findings',
      ...OVER_THE_REVIEW,
      run: async ({ data }) => {
        const state = reviewStateSchema.parse(data)
        const { posted } = await input.publishReviewFindings({
          pullRequestNumber: state.pullRequestNumber,
          cycleNumber: state.cycleNumber,
          findings: state.found,
        })
        requireUsableReviews(state)
        return {
          ...state,
          found: [],
          findings: posted.map((finding) => ({
            ...finding,
            source: 'agent',
            headline: finding.summary,
            threadId: null,
            url: '',
          })),
        }
      },
    },
  ]
}

/** One reviewer that stopped can review again in the next cycle. Without any verdict nobody can. */
function requireUsableReviews(state: ReviewState): void {
  const nobodyFinished = Object.values(state.reviewerStatuses).every(
    (status) => status === DID_NOT_FINISH,
  )
  const stopping = state.unfinishedReviews.filter(
    ({ changedWorktree }) => changedWorktree || nobodyFinished,
  )
  if (stopping.length === 0) return
  throw new RunFailed(
    stopping
      .map(({ reviewer, reason }) => `The ${reviewer} did not finish its review. ${reason}`)
      .join('\n'),
  )
}

function codeRabbitStep(input: BuildWorkflowInput): WorkflowStepDefinition {
  return {
    id: 'wait-for-coderabbit',
    ...OVER_THE_REVIEW,
    ...WAITING_FOR_A_PERSON,
    run: async (behaviour) => {
      const state = reviewStateSchema.parse(behaviour.data)
      const heard = await hear(input, state, behaviour)
      if (heard.kind === 'waits') return await behaviour.suspend(heard.request.toJSON())
      if (!state.cyclesReview) return state
      const settled = { ...state, ...settledWith(state, heard) }
      if (isSkipped(heard)) {
        return {
          ...settled,
          coderabbitStatus: 'not-reviewed',
          coderabbitReason: null,
          decisions: [
            ...settled.decisions,
            'A person decided to go on without the review of CodeRabbit.',
          ],
        }
      }
      const review = await input.waitForCodeRabbit({
        pullRequestNumber: state.pullRequestNumber,
        commitSha: state.commitSha,
      })
      if (review.status === 'not-reviewed') {
        return await behaviour.suspend(
          waitAgain(
            PersonRequest.fromStop({
              raisedBy: 'factory',
              title: "CodeRabbit didn't review the pull request",
              context: `CodeRabbit didn't review the commit ${state.commitSha} of ${state.pullRequestUrl} in half an hour.`,
              request: 'Do I wait for it again?',
              needs: 'Continue to wait again, or go on without its review.',
              canSkip: true,
            }).toJSON(),
            heard,
            {},
          ),
        )
      }
      return {
        ...settled,
        approved: state.approved && review.approves,
        coderabbitStatus: review.status,
        coderabbitReason: review.reason,
      }
    },
  }
}

/** Nobody has to look at the pull request before its checks on GitHub have passed. */
function githubChecksStep(input: BuildWorkflowInput): WorkflowStepDefinition {
  return {
    id: 'wait-for-github-checks',
    ...OVER_THE_REVIEW,
    ...WAITING_FOR_A_PERSON,
    retries: RETRIES_AT_A_REMOTE_CALL,
    run: async (behaviour) => {
      const asked = reviewStateSchema.parse(behaviour.data)
      const heard = await hear(input, asked, behaviour)
      if (heard.kind === 'waits') return await behaviour.suspend(heard.request.toJSON())
      const person = heard.kind === 'settled' ? await commitsOfPerson(input, asked) : null
      if (person !== null && !person.clean) {
        return await behaviour.suspend(
          waitAgain(stopForChecks(uncommittedWork(asked, person)).toJSON(), heard, {}),
        )
      }
      const state = { ...asked, ...settledWith(asked, heard), ...person?.newest }
      if (isSkipped(heard)) {
        return {
          ...state,
          checkedSha: state.commitSha,
          githubChecks: 'left-out',
          decisions: [
            ...state.decisions,
            'A person decided to go on without the checks on GitHub.',
          ],
        }
      }
      const agentsTried = state.failedSha === state.commitSha
      const checks = await input.waitForGithubChecks({
        pullRequestNumber: state.pullRequestNumber,
        commitSha: state.commitSha,
        runAgain: agentsTried || heard.kind === 'settled',
      })
      if (checks.status === 'passed') {
        return { ...state, checkedSha: state.commitSha, githubChecks: 'passed', failedChecks: [] }
      }
      const isLastCycle = state.cycleNumber >= ReviewCycleLimit.singleton().lastCycle()
      if (checks.status === 'failed' && !agentsTried && !isLastCycle) {
        return await withFailedChecks(input, state, checks.failed)
      }
      const unsettled = unsettledChecks(state, { ...checks, status: checks.status })
      return await behaviour.suspend(waitAgain(stopForChecks(unsettled).toJSON(), heard, {}))
    },
  }
}

type ChecksProblem = {
  readonly title: string
  readonly context: string
  readonly request: string
}

function stopForChecks(problem: ChecksProblem): PersonRequest {
  return PersonRequest.fromStop({
    ...problem,
    raisedBy: 'factory',
    needs: 'Continue when it is time to look again, or go on without the checks.',
    canSkip: true,
  })
}

/** The review state with the failed checks as feedback for the agents. */
async function withFailedChecks(
  input: BuildWorkflowInput,
  state: ReviewState,
  failed: WaitForGithubChecksResult['failed'],
): Promise<ReviewState> {
  const published = await input.publishFailedChecks({
    pullRequestNumber: state.pullRequestNumber,
    commitSha: state.commitSha,
    cycleNumber: state.cycleNumber,
    failed,
  })
  return {
    ...state,
    approved: false,
    failedSha: state.commitSha,
    githubChecks: null,
    failedChecks: [...failed],
    findings: [
      ...state.findings,
      {
        ...published,
        reviewer: 'GitHub checks',
        source: 'bot',
        file: null,
        line: null,
        rule: null,
        threadId: null,
        url: '',
        inThread: false,
        agreed: null,
      },
    ],
  }
}

/** Brings the commits that a person made while the run waited to GitHub. */
async function commitsOfPerson(input: BuildWorkflowInput, state: ReviewState) {
  const { worktreePath, branch } = state
  await input.pullBranch({ worktreePath, branch })
  const { clean, status, hasCommit, sha, changedFiles } = await input.checkWorkCommitted({
    worktreePath,
    from: state.commitSha,
  })
  if (!clean || !hasCommit) return { clean, status, newest: {} }
  await input.pushBranch({ worktreePath, branch })
  return { clean, status, newest: { commitSha: sha, changedFiles: [...changedFiles] } }
}

function uncommittedWork(state: ReviewState, work: { readonly status: string }): ChecksProblem {
  return {
    title: 'Some changes have no commit',
    context: `The folder ${state.worktreePath} has changes without a commit: ${work.status}.`,
    request: 'Can you commit them or undo them?',
  }
}

/** Why a person has to look at the checks. */
function unsettledChecks(
  state: ReviewState,
  checks: WaitForGithubChecksResult & {
    readonly status: Exclude<WaitForGithubChecksResult['status'], 'passed'>
  },
): ChecksProblem {
  const place = `on GitHub or in the folder ${state.worktreePath}`
  switch (checks.status) {
    case 'conflicts':
      return {
        title: 'The pull request has conflicts',
        context: `GitHub doesn't run the checks of ${state.pullRequestUrl}, because it has conflicts. You can solve them ${place}. Commit there.`,
        request: 'Can you solve the conflicts?',
      }
    case 'none':
      return {
        title: "GitHub didn't start any check",
        context: `The commit ${state.commitSha} of ${state.pullRequestUrl} has no check.`,
        request: 'Do I look again?',
      }
    case 'running':
      return {
        title: 'The checks on GitHub still run after an hour',
        context: [
          `These checks of ${state.pullRequestUrl} still run:`,
          checks.running.map((name) => `- ${name}`).join('\n'),
        ].join('\n\n'),
        request: 'Do I wait for them again?',
      }
    case 'failed':
      return {
        title: 'The checks on GitHub still fail',
        context: [
          `The agents worked on these checks of ${state.pullRequestUrl}, but they still fail:`,
          checks.failed.map(({ name, url }) => `- [${name}](${url})`).join('\n'),
          `You can fix them ${place}. Commit there.`,
        ].join('\n\n'),
        request: 'Do I run them again?',
      }
  }
}

function feedbackSteps(input: BuildWorkflowInput): readonly WorkflowStepDefinition[] {
  return [
    {
      id: 'collect-feedback',
      ...OVER_THE_REVIEW,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = reviewStateSchema.parse(data)
        if (!state.cyclesReview) return state
        const { items } = await input.collectFeedback({
          pullRequestNumber: state.pullRequestNumber,
          known: state.findings,
          includeOutsiders: state.fixApproval,
        })
        return { ...state, findings: items, approved: state.approved && items.length === 0 }
      },
    },
    {
      id: 'plan-responses',
      ...OVER_THE_REVIEW,
      ...WAITING_FOR_A_PERSON,
      run: async (behaviour) => {
        const state = reviewStateSchema.parse(behaviour.data)
        const heard = await hear(input, state, behaviour)
        if (heard.kind === 'waits') return await behaviour.suspend(heard.request.toJSON())
        if (!state.fixApproval || itemsToPlan(state).length === 0) return state
        const { outcome: planned } = await input.proposeResponses(
          proposalInputOf(
            state,
            heard.kind === 'nothing' ? null : { responses: [], words: heard.words },
          ),
        )
        if (planned.kind === 'waiting') {
          return await behaviour.suspend(waitAgain(planned.request, heard, {}))
        }
        return { ...state, ...settledWith(state, heard), responses: planned.responses }
      },
    },
    {
      id: 'wait-for-responses-approval',
      ...OVER_THE_REVIEW,
      ...WAITING_FOR_A_PERSON,
      run: async (behaviour) => {
        const state = reviewStateSchema.parse(behaviour.data)
        const heard = await hear(input, state, behaviour)
        switch (heard.kind) {
          case 'nothing':
            return state.responses.length === 0
              ? state
              : await behaviour.suspend(PersonRequest.fromResponses(state).toJSON())
          case 'waits':
            return await behaviour.suspend(heard.request.toJSON())
          case 'settled':
            return await decideOnResponses(input, state, heard, behaviour)
        }
      },
    },
    {
      id: 'record-approved-responses',
      ...OVER_THE_REVIEW,
      run: async ({ data }) => {
        const state = reviewStateSchema.parse(data)
        const recorded = await input.recordApprovedResponses({
          pullRequestNumber: state.pullRequestNumber,
          pullRequestBody: state.pullRequestBody,
          cycleNumber: state.cycleNumber,
          items: state.findings,
          responses: state.responses,
        })
        return {
          ...state,
          pullRequestBody: recorded.pullRequestBody,
          findings: recorded.itemsToAddress,
        }
      },
    },
    {
      id: 'address-feedback',
      ...OVER_THE_REVIEW,
      ...WAITING_FOR_A_PERSON,
      run: async (behaviour) => {
        const state = reviewStateSchema.parse(behaviour.data)
        const heard = await hear(input, state, behaviour)
        if (heard.kind === 'waits') return await behaviour.suspend(heard.request.toJSON())
        if (state.findings.length === 0) return state
        const { outcome: feedback } = await input.addressFeedback({
          model: state.model,
          thinking: state.thinking,
          worktreePath: state.worktreePath,
          subject: state.subject,
          items: state.findings,
          approvedResponses: state.fixApproval ? fixesOf(state) : null,
          baseSha: state.commitSha,
          answer: answerFrom(heard, []),
        })
        if (feedback.kind === 'waiting') {
          return await behaviour.suspend(waitAgain(feedback.request, heard, {}))
        }
        return { ...state, ...settledWith(state, heard), resolutions: feedback.resolutions }
      },
    },
    {
      id: 'push-branch',
      ...OVER_THE_REVIEW,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = reviewStateSchema.parse(data)
        const committed = await input.checkWorkCommitted({
          worktreePath: state.worktreePath,
          from: state.commitSha,
        })
        if (!committed.clean) {
          throw new RunFailed(`The worktree still has changes: ${committed.status}`)
        }
        if (committed.hasCommit) {
          await input.pushBranch({ worktreePath: state.worktreePath, branch: state.branch })
        }
        const pushed = {
          ...state,
          reviewedSha: state.commitSha,
          commitSha: committed.sha,
          changedFiles: [...committed.changedFiles],
          feedbackCycleNumber: state.cycleNumber,
        }
        return { ...pushed, cycleNumber: state.cycleNumber + (reviewIsComplete(pushed) ? 0 : 1) }
      },
    },
    {
      id: 'plan-review-replies',
      inputSchema: reviewStateSchema,
      outputSchema: z.array(answerTaskSchema).nonempty(),
      ...ROUTINE,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const state = reviewStateSchema.parse(data)
        await input.requireCommitOnGithub(state)
        const answers = state.findings.flatMap((item) =>
          state.resolutions
            .filter((resolution) => resolution.commentId === item.commentId)
            .map((resolution) => ({ state, answer: { item, resolution } })),
        )
        return answers.length === 0 ? [{ state, answer: null }] : answers
      },
    },
    {
      id: 'reply-to-review-comment',
      inputSchema: answerTaskSchema,
      outputSchema: answerTaskSchema,
      ...ROUTINE,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const task = answerTaskSchema.parse(data)
        if (task.answer !== null) {
          await input.answerFeedback({
            pullRequestNumber: task.state.pullRequestNumber,
            cycleNumber: task.state.feedbackCycleNumber,
            planned: task.state.fixApproval,
            ...task.answer,
          })
        }
        return task
      },
    },
    {
      id: 'close-review-replies',
      inputSchema: z.array(answerTaskSchema).nonempty(),
      outputSchema: reviewStateSchema,
      ...ROUTINE,
      retries: RETRIES_AT_A_REMOTE_CALL,
      run: async ({ data }) => {
        const tasks = z.array(answerTaskSchema).nonempty().parse(data)
        for (const { answer } of tasks) {
          const threadId = answer?.resolution.outcome === 'addressed' ? answer.item.threadId : null
          if (threadId !== null) await input.resolveReviewThread({ threadId })
        }
        const { state } = tasks[0]
        return {
          ...state,
          decisions: [...state.decisions, ...settledIn(state)],
          findings: [],
          responses: [],
          resolutions: [],
        }
      },
    },
  ]
}

function proposalInputOf(
  state: ReviewState,
  revision: ProposeResponsesInput['revision'],
): ProposeResponsesInput {
  return {
    model: state.model,
    thinking: state.thinking,
    worktreePath: state.worktreePath,
    subject: state.subject,
    items: itemsToPlan(state),
    revision,
  }
}

/** A response that a person approved earlier needs its change. It doesn't need a new approval. */
function itemsToPlan(state: ReviewState): ReviewState['findings'] {
  return state.findings.filter((item) => item.agreed === null)
}

/** Carries on with the approved responses, or plans them again and asks again. */
async function decideOnResponses(
  input: BuildWorkflowInput,
  state: ReviewState,
  heard: Settled,
  behaviour: StepBehaviour,
): Promise<unknown> {
  const { request, words } = heard
  const shown = request.responses().toJSON()
  if (heard.reply.kind() === 'approve') {
    return { ...state, ...settledWith(state, heard), responses: shown }
  }
  const { outcome: planned } = await input.proposeResponses(
    proposalInputOf(state, { responses: shown, words }),
  )
  if (planned.kind === 'waiting') {
    return await behaviour.suspend(waitAgain(planned.request, heard, { responses: shown }))
  }
  return await behaviour.suspend(
    PersonRequest.fromResponses({ ...state, responses: planned.responses })
      .after(request, {})
      .toJSON(),
  )
}

function fixesOf(state: ReviewState): readonly unknown[] {
  return FeedbackResponses.parse(state.responses)
    .fixes()
    .map((response) => response.toJSON())
}

/** What this cycle settled, for the reviewers of the next one. */
function settledIn(state: ReviewState): readonly string[] {
  if (state.fixApproval) {
    return FeedbackResponses.parse(state.responses)
      .all()
      .map((response) => `A person approved this response. ${response.agreement()}`)
  }
  return state.findings.flatMap((item) =>
    state.resolutions
      .filter((resolution) => resolution.commentId === item.commentId)
      .map(
        (resolution) =>
          `The implementer answered [${item.reviewer}] ${item.headline}\n  ${resolution.outcome}: ${resolution.response}`,
      ),
  )
}

function openReviewStep(input: BuildWorkflowInput): WorkflowStepDefinition {
  return {
    id: 'open-pull-request-review',
    ...OVER_THE_REVIEW,
    run: async ({ data }) => {
      const asked = reviewStateSchema.parse(data)
      const { opened, baseBranch } = await withPullRequest(
        input,
        asked,
        input.openPullRequestForReview,
      )
      const mergeBase = await input.findMergeBase({ ...opened, baseBranch })
      if (mergeBase === opened.commitSha) {
        throw new RunFailed(
          `There is nothing to review. The branch ${baseBranch} already has every commit of the pull request ${String(opened.pullRequestNumber)}.`,
        )
      }
      const { reviewers } = await input.startReview({
        pullRequestNumber: opened.pullRequestNumber,
        reviewers: asked.reviewers,
        linkedIssues: opened.linkedIssues.length,
      })
      return { ...opened, mergeBase, reviewers }
    },
  }
}

function reportReviewStep(input: BuildWorkflowInput): WorkflowStepDefinition {
  return {
    id: 'report-review',
    ...OVER_THE_REVIEW,
    retries: RETRIES_AT_A_REMOTE_CALL,
    run: async ({ data }) => {
      const state = reviewStateSchema.parse(data)
      await input.reportReview({ kind: 'reviewed', ...state })
      return state
    },
  }
}

function openBranchStep(input: BuildWorkflowInput): WorkflowStepDefinition {
  return {
    id: 'open-pull-request-branch',
    ...OVER_THE_REVIEW,
    run: async ({ data }) => {
      const { opened } = await withPullRequest(
        input,
        reviewStateSchema.parse(data),
        input.openPullRequestBranch,
      )
      await input.installDependencies({ worktreePath: opened.worktreePath })
      return opened
    },
  }
}

function reportFeedbackStep(input: BuildWorkflowInput): WorkflowStepDefinition {
  return {
    id: 'report-feedback',
    ...OVER_THE_REVIEW,
    retries: RETRIES_AT_A_REMOTE_CALL,
    run: async ({ data }) => await withOpenFeedback(input, reviewStateSchema.parse(data)),
  }
}

/** The review state for a pull request that no run of the factory opened. */
async function withPullRequest(
  input: BuildWorkflowInput,
  state: ReviewState,
  open: BuildWorkflowInput['openPullRequestForReview'],
): Promise<{ readonly opened: ReviewState; readonly baseBranch: string }> {
  const opened = await open({
    pullRequestNumber: state.pullRequestNumber,
    worktreesDirectory: state.worktreesDirectory,
    runId: state.runId,
  })
  input.readRepoGuidance(opened.worktreePath)
  const { decisions } = await input.collectFeedback({
    pullRequestNumber: state.pullRequestNumber,
    known: [],
    includeOutsiders: false,
  })
  return {
    baseBranch: opened.baseBranch,
    opened: {
      ...state,
      pullRequestTitle: opened.title,
      pullRequestBody: opened.body,
      pullRequestUrl: opened.url,
      linkedIssues: [...opened.linkedIssues],
      worktreePath: opened.worktreePath,
      branch: opened.branch,
      isFromFork: opened.isFromFork,
      commitSha: opened.commitSha,
      decisions: [...decisions],
    },
  }
}

/** The review state with the feedback that is still open on GitHub. */
async function withOpenFeedback(
  input: BuildWorkflowInput,
  state: ReviewState,
): Promise<ReviewState> {
  const { openThreads, changesRequestedBy } = await input.collectFeedback({
    pullRequestNumber: state.pullRequestNumber,
    known: [],
    includeOutsiders: false,
  })
  return { ...state, openThreads: [...openThreads], changesRequestedBy: [...changesRequestedBy] }
}

/** The status of a reviewer that stopped before it returned a verdict. */
const DID_NOT_FINISH = 'UNFINISHED'

type ReviewerName = keyof z.infer<typeof reviewOutcomesSchema>

const PULL_REQUEST_HEADINGS = [
  '## Description',
  '## Linked Issue',
  '## What Problem Does This PR Solve?',
  '## Acceptance Criteria',
  '## Key Changes',
  '## Validation',
]

const A_SUMMARY_WORTH_READING = 80

/** How much of a usable plan the planner came back with. */
function scorePlan(judged: { readonly outcome: unknown }): number {
  const state = runStateSchema.parse(judged.outcome)
  return shareOf([
    state.planItems.length > 0,
    state.planItems.length > 0 &&
      state.planItems.every((item) => item.name.trim() !== '' && item.description.trim() !== ''),
  ])
}

/** How much of the repository's pull request format the writer actually filled in. */
function scorePullRequest(judged: { readonly outcome: unknown }): number {
  const state = runStateSchema.parse(judged.outcome)
  return shareOf([
    PullRequestDraft.from({
      title: state.pullRequestTitle,
      description: state.pullRequestBody,
    })
      .validate()
      .isValid(),
    ...PULL_REQUEST_HEADINGS.map((heading) => state.pullRequestBody.includes(heading)),
  ])
}

/** How many of a reviewer's findings say which rule they apply and what good looks like. */
function scoreReview(judged: { readonly outcome: unknown }): number {
  const review = reviewOutcomeSchema.parse(judged.outcome)
  if (review.unfinished !== null) return 0
  if (review.findings.length === 0) return 1
  return shareOf(
    review.findings.map(
      (finding) => finding.rule !== null && finding.summary.length >= A_SUMMARY_WORTH_READING,
    ),
  )
}

function shareOf(checks: readonly boolean[]): number {
  return checks.filter((passed) => passed).length / checks.length
}

/** Folds what the reviewers found in this cycle back into one review state. */
function reviewedState(reviews: z.infer<typeof reviewOutcomesSchema>): ReviewState {
  const taken = [
    ['architecture-review', reviews['architecture-review']],
    ['code-review', reviews['code-review']],
    ['bug-scanner', reviews['bug-scanner']],
    ['task-check', reviews['task-check']],
  ] as const
  return {
    ...reviews['architecture-review'].state,
    cycleVerdicts: taken.flatMap(([, review]) => review.verdicts),
    unfinishedReviews: taken.flatMap(([, review]) => review.unfinished ?? []),
    found: taken.flatMap(([reviewer, review]) =>
      review.findings.map((finding) => ({ ...finding, reviewer })),
    ),
  }
}

function reviewStep(input: BuildWorkflowInput, reviewer: ReviewerName): WorkflowStepDefinition {
  return {
    id: reviewer,
    inputSchema: reviewStateSchema,
    outputSchema: reviewOutcomeSchema,
    ...ROUTINE,
    scoreWith: scoreReview,
    run: async ({ data }) => {
      const state = reviewStateSchema.parse(data)
      const unchanged = { state, verdicts: [], findings: [], unfinished: null }
      const previous = state.reviewerStatuses[reviewer]
      const chosen = Reviewers.parse(state.reviewers).includes(Reviewer.fromName(reviewer))
      if (!chosen || previous === 'APPROVED' || !state.cyclesReview) return unchanged
      const reviewedBefore = state.reviewedSha !== '' && previous !== DID_NOT_FINISH
      const range = {
        worktreePath: state.worktreePath,
        from: reviewedBefore ? state.reviewedSha : state.mergeBase,
        to: state.commitSha,
      }
      const { change } = await input.readPullRequestDiff(range)
      const { outcome: review } = await input.reviewChange({
        ...range,
        model: state.model,
        thinking: state.thinking,
        subject: state.subject,
        reviewer,
        pullRequestNumber: state.pullRequestNumber,
        pullRequestTitle: state.pullRequestTitle,
        pullRequestBody: state.pullRequestBody,
        linkedIssues: state.linkedIssues,
        decisions: state.decisions,
        raisedFindingsBefore: previous === 'OPEN_FEEDBACK',
        isFromFork: state.isFromFork,
        change,
        reviewedBefore,
      })
      switch (review.kind) {
        case 'verdict': {
          const findings = [...review.findings]
          return {
            ...unchanged,
            verdicts: [{ reviewer, status: review.status, findings }],
            findings,
          }
        }
        case 'unfinished':
          return {
            ...unchanged,
            unfinished: {
              reviewer,
              reason: review.reason,
              changedWorktree: review.changedWorktree,
            },
          }
      }
    },
  }
}

type Settled = {
  readonly kind: 'settled'
  readonly request: PersonRequest
  readonly reply: PersonReply
  /** What the person and the agents said, oldest first. */
  readonly words: readonly string[]
}

type Heard =
  | { readonly kind: 'nothing' }
  /** The step still needs something from the person. */
  | { readonly kind: 'waits'; readonly request: PersonRequest }
  | Settled

type Talk = Pick<AnswerPersonInput, 'model' | 'thinking' | 'worktreePath' | 'subject'>

function talkAboutRun(state: RunState): Talk {
  return { ...state, subject: `issue-${String(state.issueNumber)}` }
}

/**
 * What the person said to a step that waited, or nothing when the step runs for the first time. An
 * agent answers the person first, and the step carries on once everything is decided.
 */
async function hear(
  input: BuildWorkflowInput,
  { model, thinking, worktreePath, subject }: Talk,
  behaviour: StepBehaviour,
): Promise<Heard> {
  if (behaviour.resumeData === undefined) return { kind: 'nothing' }
  const request = PersonRequest.parse(behaviour.suspendData)
  const reply = PersonReply.parse(behaviour.resumeData)
  const words = reply.words()
  const conversation = request.addressedBy(reply)
  const saidAt = new Date().toISOString()
  if (request.refusalOf(reply) !== null) return { kind: 'waits', request }
  if (words === null || conversation === undefined) {
    return settledBy(request.decidedBy(reply, saidAt), reply)
  }
  const answer = await input.answerPerson({
    model,
    thinking,
    worktreePath,
    subject,
    conversation: conversation.toJSON(),
    plan: request.plan(),
    words,
    canDecide: request.isDecidedByWords(),
  })
  return settledBy(
    request.answeredWith(reply, answer, { saidAt, answeredAt: new Date().toISOString() }),
    reply,
  )
}

function settledBy(request: PersonRequest, reply: PersonReply): Heard {
  return request.isSettled()
    ? { kind: 'settled', request, reply, words: request.words() }
    : { kind: 'waits', request }
}

function isSkipped(heard: Heard): boolean {
  return heard.kind === 'settled' && heard.reply.kind() === 'skip'
}

/** What the state of the run remembers of a settled request. */
function settledWith(
  state: Pick<RunState, 'decisions' | 'conversations'>,
  heard: Heard,
): Pick<RunState, 'decisions' | 'conversations'> {
  const { decisions, conversations } = state
  if (heard.kind !== 'settled') return { decisions, conversations }
  return {
    decisions: [...decisions, ...heard.words],
    conversations: [
      ...conversations,
      ...heard.request.conversations().map((each) => each.toJSON()),
    ],
  }
}

/** What an agent asks next, with what was settled before and the work that it needs again. */
function waitAgain(
  request: Payload,
  heard: Heard,
  unfinished: { readonly plan?: string | null; readonly responses?: readonly unknown[] },
): Payload {
  return PersonRequest.parse(request)
    .after(heard.kind === 'settled' ? heard.request : null, unfinished)
    .toJSON()
}

function answerFrom(heard: Heard, saidBefore: readonly string[]): PersonAnswer | null {
  if (heard.kind === 'settled') {
    return {
      words: [...saidBefore, ...heard.words],
      wasStopped: heard.request.kind() === 'stopped',
    }
  }
  return saidBefore.length === 0 ? null : { words: saidBefore, wasStopped: false }
}

/** What the person already said to the planner. An approved plan has it in it. */
function clarifiedIn(state: RunState): readonly string[] {
  return state.planApproval ? [] : state.decisions
}

/** The review ends with a commit whose checks on GitHub are settled. */
function reviewIsComplete(state: ReviewState): boolean {
  const reviewed = !state.cyclesReview || state.approved || state.limitReached
  return reviewed && state.checkedSha === state.commitSha
}

/** @riviere-role domain-error */
class RunFailed extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RunFailed'
  }
}

/** @riviere-role domain-error */
class ReviewCycleFailed extends Error {
  constructor(cycleNumber: number, reason: string) {
    super(`The review cycle ${String(cycleNumber)} stopped. ${reason}`)
    this.name = 'ReviewCycleFailed'
  }
}
