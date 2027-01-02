import { Mastra } from '@mastra/core'
import { InMemoryStore } from '@mastra/core/storage'
import { createPlannedMastraWorkflow } from '../../../../infra/external-clients/mastra/planned-workflow'
import { AddressFeedback } from '../address-feedback'
import { AnswerFeedback } from '../answer-feedback'
import { AnswerPerson } from '../answer-person'
import { BuildWorkflow } from '../build-workflow'
import type { BuildWorkflowInput } from '../build-workflow-input'
import { CloseReviewCycle } from '../close-review-cycle'
import { CollectFeedback } from '../collect-feedback'
import { DraftPlan } from '../draft-plan'
import { DraftPullRequest } from '../draft-pull-request'
import { ImplementPlan } from '../implement-plan'
import { ProposeResponses } from '../propose-responses'
import { PublishFailedChecks } from '../publish-failed-checks'
import { PublishPlan } from '../publish-plan'
import { PublishReviewFindings } from '../publish-review-findings'
import { RecordApprovedResponses } from '../record-approved-responses'
import { ReportReview } from '../report-review'
import { ReviewChange } from '../review-change'
import { RunAgent } from '../run-agent'
import type { AgentGenerationInput, AgentGenerationResult } from '../run-agent'
import { StartReview } from '../start-review'
import { WaitForCodeRabbit } from '../wait-for-code-rabbit'
import { WaitForGithubChecks } from '../wait-for-github-checks'
import {
  committedWork,
  finishedWork,
  generated,
  plan,
  pullRequestDraft,
  understoodAs,
} from './agent-test-fixtures'
import { conversation, reviewedCommit } from './conversation-test-fixtures'

const MODEL = 'anthropic/claude-sonnet-4-6'

/** The outside world of a run: the model, git and GitHub. */
export type World = Pick<
  BuildWorkflowInput,
  | 'loadIssue'
  | 'prepareBranch'
  | 'openPullRequestForReview'
  | 'openPullRequestBranch'
  | 'installDependencies'
  | 'readRepoGuidance'
  | 'checkWorkCommitted'
  | 'pushBranch'
  | 'pullBranch'
  | 'requireCommitOnGithub'
  | 'openPullRequest'
  | 'findMergeBase'
  | 'readPullRequestDiff'
  | 'resolveReviewThread'
  | 'recordRunOutcome'
> & {
  readonly generate: (request: AgentGenerationInput) => Promise<AgentGenerationResult>
  readonly readWorktreeState: () => Promise<string>
  readonly publishReviewFinding: ConstructorParameters<typeof PublishReviewFindings>[0]
  readonly readConversation: () => Promise<unknown>
  readonly commentOnIssue: (request: {
    readonly issueNumber: number
    readonly body: string
  }) => Promise<{
    readonly commentId: number
    readonly createdAt: string
    readonly url: string
  }>
  readonly commentOnPullRequest: (request: {
    readonly pullRequestNumber: number
    readonly body: string
  }) => Promise<{ readonly commentId: number }>
  readonly replyToReviewComment: (request: {
    readonly pullRequestNumber: number
    readonly commentId: number
    readonly body: string
  }) => Promise<void>
  readonly readChecks: (commit: { readonly commitSha: string }) => Promise<unknown>
  readonly runFailedChecksAgain: (urls: readonly string[]) => Promise<void>
  readonly readPullRequestBody: () => Promise<string>
  readonly replacePullRequestBody: (request: {
    readonly pullRequestNumber: number
    readonly body: string
  }) => Promise<void>
}

export const startInput = {
  issueNumber: 455,
  model: MODEL,
  thinking: 'low',
  reviewers: ['architecture-review', 'code-review', 'bug-scanner', 'task-check'],
  worktreesDirectory: '/worktrees',
  planApproval: false,
  fixApproval: false,
}

export function reviewInput(overrides: Readonly<Record<string, unknown>> = {}) {
  return {
    runId: 'issue-455',
    subject: 'issue-455',
    model: MODEL,
    thinking: 'low',
    reviewers: ['architecture-review', 'code-review', 'bug-scanner', 'task-check'],
    fixApproval: false,
    worktreesDirectory: '/worktrees',
    linkedIssues: [{ number: 455, title: 'Add a review cycle', body: 'The problem.' }],
    pullRequestNumber: 549,
    pullRequestTitle: 'feat(factory): add a review cycle',
    pullRequestBody: '## Description',
    worktreePath: '/worktrees/issue-455',
    branch: 'issue-455-add-a-review-cycle',
    commitSha: reviewedCommit,
    ...overrides,
  }
}

export function commentsIn(prompt: string): readonly number[] {
  return [...prompt.matchAll(/comment[ =]"?(\d+)/g)].map((match) => Number(match[1]))
}

export function proposalsFor(prompt: string, action = 'fix'): AgentGenerationResult {
  return generated({
    responses: commentsIn(prompt).map((commentId) => ({
      commentId,
      problem: 'The client is in the way.',
      action,
      response: 'The port replaces the client.',
      scopeChange: null,
    })),
  })
}

export function resolutionsFor(prompt: string, outcome = 'addressed'): AgentGenerationResult {
  return generated({
    resolutions: [...new Set(commentsIn(prompt))].map((commentId) => ({
      commentId,
      outcome,
      response: 'The port is used now.',
    })),
  })
}

/** A model that does everything it is asked to, and approves and understands everything. */
export async function helpfulModel(request: AgentGenerationInput): Promise<AgentGenerationResult> {
  if (isTalk(request)) return understoodAs('decision', 'I will do that.')
  switch (request.agentId) {
    case 'planner':
      return generated(plan)
    case 'pull-request-writer':
      return generated(pullRequestDraft)
    case 'implementer':
      return implementerAnswer(request.prompt)
    default:
      return generated({ status: 'APPROVED', findings: [] })
  }
}

/** Whether the agent talks with the person about what it raised, instead of working. */
export function isTalk(request: Pick<AgentGenerationInput, 'prompt'>): boolean {
  return request.prompt.startsWith('<conversation>')
}

function implementerAnswer(prompt: string): AgentGenerationResult {
  if (prompt.startsWith('Plan the responses')) return proposalsFor(prompt)
  return prompt.startsWith('Here is the feedback')
    ? resolutionsFor(prompt)
    : generated(finishedWork)
}

export const openedPullRequest = {
  worktreePath: '/worktrees/pull-request-549',
  branch: 'issue-455-add-a-review-cycle',
  baseBranch: 'main',
  isFromFork: false,
  commitSha: reviewedCommit,
  title: 'feat(factory): add a review cycle',
  body: '## Description',
  url: 'https://github.test/pull/549',
  linkedIssues: [{ number: 455, title: 'Add a review cycle', body: 'The problem.' }],
}

/** The checks of a pull request by their names. */
export function githubChecks(
  states: Readonly<Record<string, 'running' | 'passed' | 'failed'>>,
  hasConflicts = false,
) {
  return {
    hasConflicts,
    checks: Object.entries(states).map(([name, state]) => ({
      name,
      state,
      url: `https://github.test/checks/${name}`,
    })),
  }
}

function world(overrides: Partial<World>): World {
  return {
    loadIssue: async () => ({ title: 'Add a review cycle', body: 'The problem.' }),
    prepareBranch: async () => ({
      worktreePath: '/worktrees/issue-455-add-a-review-cycle',
      branch: 'issue-455-add-a-review-cycle',
    }),
    openPullRequestForReview: async () => openedPullRequest,
    openPullRequestBranch: async () => openedPullRequest,
    installDependencies: async () => undefined,
    readRepoGuidance: () => 'REPO RULES',
    generate: helpfulModel,
    readWorktreeState: async () => 'unchanged',
    publishReviewFinding: async ({ comment }) => comment.line,
    checkWorkCommitted: async () => committedWork,
    pushBranch: async () => undefined,
    pullBranch: async () => undefined,
    requireCommitOnGithub: async () => undefined,
    openPullRequest: async () => ({ number: 549, url: 'https://github.test/pull/549' }),
    findMergeBase: async () => 'the-merge-base',
    readPullRequestDiff: async () => ({ change: { kind: 'whole', diff: 'diff --git a/x b/x' } }),
    readConversation: async () => conversation(),
    readChecks: async () => githubChecks({ main: 'passed' }),
    runFailedChecksAgain: async () => undefined,
    commentOnIssue: async () => ({
      commentId: 7000,
      createdAt: '2026-10-18T10:00:00Z',
      url: 'https://github.test/issues/455#issuecomment-7000',
    }),
    commentOnPullRequest: async () => ({ commentId: 7001 }),
    replyToReviewComment: async () => undefined,
    resolveReviewThread: async () => undefined,
    readPullRequestBody: async () => '## Description',
    replacePullRequestBody: async () => undefined,
    recordRunOutcome: async () => undefined,
    ...overrides,
  }
}

function inputFor(around: World): BuildWorkflowInput {
  const agent = new RunAgent(around.generate, around.readRepoGuidance, around.readWorktreeState)
  const runAgent: ConstructorParameters<typeof DraftPlan>[0] = async (request) =>
    await agent.execute(request)
  const { checkWorkCommitted, commentOnPullRequest, replyToReviewComment } = around
  return {
    ...around,
    answerPerson: async (request) => await new AnswerPerson(runAgent).execute(request),
    draftPlan: async (request) => await new DraftPlan(runAgent).execute(request),
    implementPlan: async (request) =>
      await new ImplementPlan(runAgent, checkWorkCommitted).execute(request),
    draftPullRequest: async (request) => await new DraftPullRequest(runAgent).execute(request),
    reviewChange: async (request) => await new ReviewChange(runAgent).execute(request),
    proposeResponses: async (request) => await new ProposeResponses(runAgent).execute(request),
    addressFeedback: async (request) =>
      await new AddressFeedback(runAgent, checkWorkCommitted).execute(request),
    publishPlan: async (request) => await new PublishPlan(around.commentOnIssue).execute(request),
    recordApprovedResponses: async (request) =>
      await new RecordApprovedResponses({
        readConversation: around.readConversation,
        replyToReviewComment,
        commentOnPullRequest,
        resolveReviewThread: around.resolveReviewThread,
        readBody: around.readPullRequestBody,
        replaceBody: around.replacePullRequestBody,
      }).execute(request),
    answerFeedback: async (request) =>
      await new AnswerFeedback(
        replyToReviewComment,
        commentOnPullRequest,
        around.readConversation,
      ).execute(request),
    startReview: async (request) => await new StartReview(commentOnPullRequest).execute(request),
    reportReview: async (request) => await new ReportReview(commentOnPullRequest).execute(request),
    closeReviewCycle: async (request) => new CloseReviewCycle().execute(request),
    publishReviewFindings: async (request) =>
      await new PublishReviewFindings(
        around.publishReviewFinding,
        commentOnPullRequest,
        around.readConversation,
      ).execute(request),
    waitForCodeRabbit: async (request) =>
      await new WaitForCodeRabbit({
        readConversation: around.readConversation,
        readCommitStatuses: async () => [],
        askForReview: async (pullRequestNumber) =>
          await commentOnPullRequest({ pullRequestNumber, body: 'Please review.' }),
        wait: async () => undefined,
      }).execute(request),
    waitForGithubChecks: async (request) =>
      await new WaitForGithubChecks({
        readChecks: around.readChecks,
        runFailedChecksAgain: around.runFailedChecksAgain,
        wait: async () => undefined,
      }).execute(request),
    publishFailedChecks: async (request) =>
      await new PublishFailedChecks({
        readLog: async ({ check }) => `The reason why ${check.name} failed.`,
        commentOnPullRequest,
        readConversation: around.readConversation,
      }).execute(request),
    collectFeedback: async (request) =>
      await new CollectFeedback(around.readConversation).execute(request),
    createWorkflow: (planned) => createPlannedMastraWorkflow(planned),
  }
}

export async function factoryIn(overrides: Partial<World> = {}, storage = new InMemoryStore()) {
  const built = new BuildWorkflow().execute(inputFor(world(overrides)))
  return new Mastra({
    storage,
    workflows: {
      'start-implementation': built.startImplementation,
      'review-cycle': built.reviewCycle,
      'review-pull-request': built.reviewPullRequest,
      'address-pull-request-feedback': built.addressPullRequestFeedback,
    },
  })
}

export async function startedIn(
  factory: Awaited<ReturnType<typeof factoryIn>>,
  runId: string,
  input: Readonly<Record<string, unknown>>,
) {
  const run = await factory.getWorkflow('start-implementation').createRun({ runId })
  await run.start({ inputData: input })
  return run
}

export async function startedRun(
  overrides: Partial<World> = {},
  input: Readonly<Record<string, unknown>> = {},
) {
  const factory = await factoryIn(overrides)
  const run = await factory.getWorkflow('start-implementation').createRun({ runId: 'issue-455' })
  const started = await run.start({ inputData: { ...startInput, ...input } })
  return { run, started }
}

export async function startedReview(
  overrides: Partial<World> = {},
  input: Readonly<Record<string, unknown>> = {},
) {
  const factory = await factoryIn(overrides)
  const run = await factory.getWorkflow('review-cycle').createRun({ runId: 'review' })
  const started = await run.start({ inputData: reviewInput(input) })
  return { run, started }
}

export async function startedOnPullRequest(
  workflow: 'review-pull-request' | 'address-pull-request-feedback',
  overrides: Partial<World> = {},
  input: Readonly<Record<string, unknown>> = {},
) {
  const factory = await factoryIn(overrides)
  const run = await factory.getWorkflow(workflow).createRun({ runId: 'pull-request-549-1' })
  const started = await run.start({
    inputData: {
      runId: 'pull-request-549-1',
      subject: 'pull-request-549',
      model: MODEL,
      thinking: 'low',
      reviewers: ['architecture-review', 'code-review', 'bug-scanner', 'task-check'],
      fixApproval: false,
      worktreesDirectory: '/worktrees',
      pullRequestNumber: 549,
      ...input,
    },
  })
  return { run, started }
}
