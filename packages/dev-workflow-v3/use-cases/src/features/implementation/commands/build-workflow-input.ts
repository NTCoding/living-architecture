import type { z } from 'zod'
import type { Workflow } from '@mastra/core/workflows'
import type { AddressFeedbackInput, AddressFeedbackResult } from './address-feedback'
import type { AnswerFeedbackInput, AnswerFeedbackResult } from './answer-feedback'
import type { AnswerPersonInput, AnswerPersonResult } from './answer-person'
import type { CheckWorkCommittedInput, CheckWorkCommittedResult } from './check-work-committed'
import type { CloseReviewCycleInput, CloseReviewCycleResult } from './close-review-cycle'
import type { CollectFeedbackInput, CollectFeedbackResult } from './collect-feedback'
import type { DraftPlanInput, DraftPlanResult } from './draft-plan'
import type { DraftPullRequestInput, DraftPullRequestResult } from './draft-pull-request'
import type { ImplementPlanInput, ImplementPlanResult } from './implement-plan'
import type { OpenPullRequestInput, OpenPullRequestResult } from './open-pull-request'
import type {
  OpenPullRequestForReviewInput,
  OpenPullRequestForReviewResult,
} from './open-pull-request-for-review'
import type { PrepareBranchInput, PrepareBranchResult } from './prepare-branch'
import type { ProposeResponsesInput, ProposeResponsesResult } from './propose-responses'
import type { PublishFailedChecksInput, PublishFailedChecksResult } from './publish-failed-checks'
import type { PublishPlanInput, PublishPlanResult } from './publish-plan'
import type {
  PublishReviewFindingsInput,
  PublishReviewFindingsResult,
} from './publish-review-findings'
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

type RunOutcome = {
  readonly workflowId: string
  readonly runId: string
  readonly status: string
}

type NestedOutcome =
  | { readonly kind: 'finished'; readonly result: unknown }
  | { readonly kind: 'suspended'; readonly payload: unknown }
  | { readonly kind: 'stopped'; readonly reason: string }

type PlannedStep = {
  readonly id: string
  readonly inputSchema: z.ZodType<unknown>
  readonly outputSchema: z.ZodType<unknown>
  readonly suspendSchema: z.ZodType<unknown> | null
  readonly resumeSchema: z.ZodType<unknown> | null
  readonly retries: number | null
  readonly scoreWith:
    | ((judged: { readonly data: unknown; readonly outcome: unknown }) => number)
    | null
  readonly run: (behaviour: {
    readonly data: unknown
    readonly resumeData: unknown
    readonly suspendData: unknown
    readonly suspend: (payload: unknown) => Promise<unknown>
    readonly workflow: (id: string) => {
      readonly start: (request: {
        readonly runId: string
        readonly input: unknown
      }) => Promise<NestedOutcome>
      readonly resume: (request: {
        readonly runId: string
        readonly resumeData: unknown
      }) => Promise<NestedOutcome>
    }
  }) => Promise<unknown>
}

type StepTurn = {
  readonly id: string
  readonly isLooped: boolean
  /** How many items the step takes at once, or null for a step that runs once. */
  readonly atOnce: number | null
}

/** The order of the steps with what each of them does. */
type PlannedWorkflow = {
  readonly id: string
  readonly stages: readonly (
    | { readonly kind: 'one'; readonly step: StepTurn }
    | { readonly kind: 'together'; readonly steps: readonly StepTurn[] }
  )[]
  /** Null when no step loops. */
  readonly loopUntil: ((state: unknown) => boolean) | null
  readonly onFailure:
    | ((failure: {
        readonly workflowId: string
        readonly runId: string
        readonly message: string
        readonly startedWith: unknown
      }) => Promise<void>)
    | null
  readonly onOutcome: ((outcome: RunOutcome) => Promise<void>) | null
  readonly steps: readonly PlannedStep[]
}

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
  readonly recordRunOutcome: (outcome: RunOutcome & { readonly message: string }) => Promise<void>
  readonly createWorkflow: (planned: PlannedWorkflow) => Workflow
}
