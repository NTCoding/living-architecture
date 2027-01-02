import { homedir, tmpdir } from 'node:os'
import { dirname } from 'node:path'
import { AddressFeedback } from '@living-architecture/dev-workflow-v3-use-cases/commands/address-feedback'
import { AnswerFeedback } from '@living-architecture/dev-workflow-v3-use-cases/commands/answer-feedback'
import { AnswerPerson } from '@living-architecture/dev-workflow-v3-use-cases/commands/answer-person'
import { BuildWorkflow } from '@living-architecture/dev-workflow-v3-use-cases/commands/build-workflow'
import { CheckAgentAction } from '@living-architecture/dev-workflow-v3-use-cases/commands/check-agent-action'
import { CheckWorkCommitted } from '@living-architecture/dev-workflow-v3-use-cases/commands/check-work-committed'
import { CloseReviewCycle } from '@living-architecture/dev-workflow-v3-use-cases/commands/close-review-cycle'
import { CollectFeedback } from '@living-architecture/dev-workflow-v3-use-cases/commands/collect-feedback'
import { CommentOnIssue } from '@living-architecture/dev-workflow-v3-use-cases/commands/comment-on-issue'
import { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-use-cases/commands/comment-on-pull-request'
import { DraftPlan } from '@living-architecture/dev-workflow-v3-use-cases/commands/draft-plan'
import { DraftPullRequest } from '@living-architecture/dev-workflow-v3-use-cases/commands/draft-pull-request'
import { ImplementPlan } from '@living-architecture/dev-workflow-v3-use-cases/commands/implement-plan'
import { InstallDependencies } from '@living-architecture/dev-workflow-v3-use-cases/commands/install-dependencies'
import { ListFactoryAgents } from '@living-architecture/dev-workflow-v3-use-cases/commands/list-factory-agents'
import { OpenPullRequest } from '@living-architecture/dev-workflow-v3-use-cases/commands/open-pull-request'
import { OpenPullRequestBranch } from '@living-architecture/dev-workflow-v3-use-cases/commands/open-pull-request-branch'
import { OpenPullRequestForReview } from '@living-architecture/dev-workflow-v3-use-cases/commands/open-pull-request-for-review'
import { PrepareBranch } from '@living-architecture/dev-workflow-v3-use-cases/commands/prepare-branch'
import { ProposeResponses } from '@living-architecture/dev-workflow-v3-use-cases/commands/propose-responses'
import { PublishFailedChecks } from '@living-architecture/dev-workflow-v3-use-cases/commands/publish-failed-checks'
import { PublishPlan } from '@living-architecture/dev-workflow-v3-use-cases/commands/publish-plan'
import { PublishReviewFindings } from '@living-architecture/dev-workflow-v3-use-cases/commands/publish-review-findings'
import { PushBranch } from '@living-architecture/dev-workflow-v3-use-cases/commands/push-branch'
import { ReadPullRequestDiff } from '@living-architecture/dev-workflow-v3-use-cases/commands/read-pull-request-diff'
import { RecordApprovedResponses } from '@living-architecture/dev-workflow-v3-use-cases/commands/record-approved-responses'
import { ReportReview } from '@living-architecture/dev-workflow-v3-use-cases/commands/report-review'
import { ReviewChange } from '@living-architecture/dev-workflow-v3-use-cases/commands/review-change'
import { RunAgent } from '@living-architecture/dev-workflow-v3-use-cases/commands/run-agent'
import { StartReview } from '@living-architecture/dev-workflow-v3-use-cases/commands/start-review'
import { WaitForCodeRabbit } from '@living-architecture/dev-workflow-v3-use-cases/commands/wait-for-code-rabbit'
import { WaitForGithubChecks } from '@living-architecture/dev-workflow-v3-use-cases/commands/wait-for-github-checks'
import {
  fetchGitDefaultBranch,
  readGitBranchCheckout,
  readGitBranchState,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/branch-state'
import { readGitCommittedWork } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/committed-work'
import {
  findGitMergeBase,
  readGitChangedFiles,
  readGitDiff,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/diff'
import { pullGitBranch } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/pull'
import {
  pushGitHead,
  requireGitCommitOnRemote,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/push'
import { takeGitFiles } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/take-files'
import {
  addGitDetachedWorktree,
  addGitPullRequestWorktree,
  addGitWorktree,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/worktree'
import { readGitWorktreeState } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/git/worktree-state'
import {
  readGithubCheckLog,
  readGithubPullRequestChecks,
  rerunGithubFailedJobs,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/check'
import { readGithubCommitStatuses } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/commit-status'
import { createGithubConversationComment } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/conversation-comment'
import { readGithubIssue } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/issue'
import {
  createGithubPullRequest,
  readGithubPullRequestBody,
  replaceGithubPullRequestBody,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/pull-request'
import {
  readGithubPullRequestConversation,
  readGithubPullRequestDetails,
  resolveGithubReviewThread,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/pull-request-conversation'
import {
  createGithubReviewComment,
  replyToGithubReviewComment,
} from '@living-architecture/dev-workflow-v3-use-cases/external-clients/github/review-comment'
import { createPlannedMastraWorkflow } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/mastra/planned-workflow'
import { installPnpmDependencies } from '@living-architecture/dev-workflow-v3-use-cases/external-clients/pnpm/install'
import { writeTextOutput } from '../infra/cli/presentation/write-text-output'
import { readRepoGuidance } from '../infra/external-clients/fs/read-repo-guidance'
import { appendToRunLog } from '../infra/external-clients/fs/run-log'
import { createAskUserTool } from '../infra/external-clients/mastra/ask-user-tool'
import { agentFrom, createAgents } from '../infra/external-clients/mastra/create-agent'
import {
  createMastraInstance,
  createMastraStorage,
} from '../infra/external-clients/mastra/create-mastra'
import { availableIsolation, createSandbox } from '../infra/external-clients/mastra/create-sandbox'
import { createAgentGeneration } from '../infra/external-clients/mastra/generate-with-agent'
import { runProcess } from '../infra/external-clients/process/run-process'

const SECONDS = 1000

/**
 * Wires the workflows and the Mastra instance of the factory for one repository.
 *
 * @riviere-role main
 */
export async function buildFactory(workingDirectory: string) {
  const state = `${workingDirectory}/.factory`
  const runCommand = runProcess
  const mastraStorage = createMastraStorage(`file:${state}/mastra.db`)
  const agents = createAgents({
    memory: mastraStorage.memory,
    tools: { 'ask-user': createAskUserTool() },
    agentNames: new ListFactoryAgents().execute({ names: undefined }).agents,
    workspaceRules: {
      refusalOf: (action) => new CheckAgentAction().execute(action).refusal,
      createSandbox: (request) =>
        createSandbox(
          {
            isolation: availableIsolation(),
            home: homedir(),
            temporaryDirectory: tmpdir(),
            nodeDirectory: dirname(dirname(process.execPath)),
            profilesDirectory: `${state}/sandboxes`,
            environment: process.env,
          },
          request,
        ),
    },
  })
  const runAgent = new RunAgent(
    createAgentGeneration({
      workingDirectory,
      agentFor: (request) => agentFrom(agents, request.id),
    }),
    readRepoGuidance,
    async (worktreePath) => await readGitWorktreeState(runCommand, worktreePath),
  )
  const letAgentWork: ConstructorParameters<typeof DraftPlan>[0] = async (request) =>
    await runAgent.execute(request)
  const checkWorkCommitted: ConstructorParameters<typeof CheckWorkCommitted>[0] = async (work) =>
    await readGitCommittedWork(runCommand, { repositoryPath: workingDirectory, ...work })
  const commentOnIssue = async ({
    issueNumber,
    body,
  }: {
    readonly issueNumber: number
    readonly body: string
  }) =>
    await createGithubConversationComment(runCommand, {
      workingDirectory,
      number: issueNumber,
      body,
    })
  const commentOnPullRequest: ConstructorParameters<typeof CommentOnPullRequest>[0] = async ({
    pullRequestNumber,
    body,
  }) =>
    await createGithubConversationComment(runCommand, {
      workingDirectory,
      number: pullRequestNumber,
      body,
    })
  const replyToReviewComment: ConstructorParameters<typeof AnswerFeedback>[0] = async (reply) => {
    await replyToGithubReviewComment(runCommand, { workingDirectory, ...reply })
  }
  const readDetails = async (pullRequestNumber: number) =>
    await readGithubPullRequestDetails(runCommand, { workingDirectory, pullRequestNumber })
  const readConversation = async (pullRequestNumber: number) =>
    await readGithubPullRequestConversation(runCommand, { workingDirectory, pullRequestNumber })
  const tellPerson = (notice: string) => {
    writeTextOutput({ text: `\n${notice}\n`, exitCode: 0 })
  }
  const resolveReviewThread = async ({ threadId }: { readonly threadId: string }) =>
    await resolveGithubReviewThread(runCommand, { workingDirectory, threadId })

  const wait = async (seconds: number): Promise<void> =>
    await new Promise((resolve) => setTimeout(resolve, seconds * SECONDS))

  const built = new BuildWorkflow().execute({
    loadIssue: async (issueNumber) =>
      await readGithubIssue(runCommand, { workingDirectory, issueNumber }),
    prepareBranch: async (request) =>
      await new PrepareBranch(
        async (wanted) =>
          await readGitBranchState(runCommand, { repositoryPath: workingDirectory, ...wanted }),
        async (worktree) => {
          await addGitWorktree(runCommand, { repositoryPath: workingDirectory, ...worktree })
        },
        tellPerson,
      ).execute(request),
    openPullRequestForReview: async (request) =>
      await new OpenPullRequestForReview(
        readDetails,
        async (worktree) =>
          await addGitPullRequestWorktree(runCommand, {
            repositoryPath: workingDirectory,
            ...worktree,
          }),
        async (instructions) => {
          const branch = await fetchGitDefaultBranch(runCommand, workingDirectory)
          await takeGitFiles(runCommand, { from: `origin/${branch}`, ...instructions })
        },
      ).execute(request),
    openPullRequestBranch: async (request) =>
      await new OpenPullRequestBranch(
        readDetails,
        async (branch) =>
          await readGitBranchCheckout(runCommand, { repositoryPath: workingDirectory, branch }),
        async (worktree) =>
          await addGitDetachedWorktree(runCommand, {
            repositoryPath: workingDirectory,
            ...worktree,
          }),
        tellPerson,
      ).execute(request),
    installDependencies: async (request) => {
      await new InstallDependencies(async ({ worktreePath }) => {
        await installPnpmDependencies(runCommand, worktreePath)
      }).execute(request)
    },
    readRepoGuidance,
    answerPerson: async (request) => await new AnswerPerson(letAgentWork).execute(request),
    draftPlan: async (request) => await new DraftPlan(letAgentWork).execute(request),
    implementPlan: async (request) =>
      await new ImplementPlan(letAgentWork, checkWorkCommitted).execute(request),
    draftPullRequest: async (request) => await new DraftPullRequest(letAgentWork).execute(request),
    reviewChange: async (request) => await new ReviewChange(letAgentWork).execute(request),
    proposeResponses: async (request) => await new ProposeResponses(letAgentWork).execute(request),
    addressFeedback: async (request) =>
      await new AddressFeedback(letAgentWork, checkWorkCommitted).execute(request),
    checkWorkCommitted: async (request) =>
      await new CheckWorkCommitted(checkWorkCommitted).execute(request),
    pushBranch: async (request) => {
      await new PushBranch(async (branch) => {
        await pushGitHead(runCommand, branch)
      }).execute(request)
    },
    requireCommitOnGithub: async (request) => await requireGitCommitOnRemote(runCommand, request),
    openPullRequest: async (request) =>
      await new OpenPullRequest(
        async ({ worktreePath, ...pullRequest }) =>
          await createGithubPullRequest(runCommand, {
            workingDirectory: worktreePath,
            ...pullRequest,
          }),
      ).execute(request),
    commentOnIssue: async (request) => await new CommentOnIssue(commentOnIssue).execute(request),
    commentOnPullRequest: async (request) =>
      await new CommentOnPullRequest(commentOnPullRequest).execute(request),
    publishPlan: async (request) => await new PublishPlan(commentOnIssue).execute(request),
    recordApprovedResponses: async (request) =>
      await new RecordApprovedResponses({
        readConversation,
        replyToReviewComment,
        commentOnPullRequest,
        resolveReviewThread,
        readBody: async (pullRequestNumber) =>
          await readGithubPullRequestBody(runCommand, { workingDirectory, pullRequestNumber }),
        replaceBody: async (body) =>
          await replaceGithubPullRequestBody(runCommand, { workingDirectory, ...body }),
      }).execute(request),
    answerFeedback: async (request) =>
      await new AnswerFeedback(
        replyToReviewComment,
        commentOnPullRequest,
        readConversation,
      ).execute(request),
    startReview: async (request) => await new StartReview(commentOnPullRequest).execute(request),
    reportReview: async (request) => await new ReportReview(commentOnPullRequest).execute(request),
    readPullRequestDiff: async (request) =>
      await new ReadPullRequestDiff(
        async (range) => await readGitDiff(runCommand, range),
        async (range) => await readGitChangedFiles(runCommand, range),
      ).execute(request),
    findMergeBase: async (request) => await findGitMergeBase(runCommand, request),
    closeReviewCycle: async (request) => new CloseReviewCycle().execute(request),
    publishReviewFindings: async (request) =>
      await new PublishReviewFindings(
        async (finding) =>
          await createGithubReviewComment(runCommand, { workingDirectory, ...finding }),
        commentOnPullRequest,
        readConversation,
      ).execute(request),
    waitForCodeRabbit: async (request) =>
      await new WaitForCodeRabbit({
        readConversation,
        readCommitStatuses: async (commitSha) =>
          await readGithubCommitStatuses(runCommand, { workingDirectory, commitSha }),
        askForReview: async (pullRequestNumber) =>
          await commentOnPullRequest({
            pullRequestNumber,
            body: '[dev-workflow-v3] @coderabbitai review',
          }),
        wait,
      }).execute(request),
    waitForGithubChecks: async (request) =>
      await new WaitForGithubChecks({
        readChecks: async (commit) =>
          await readGithubPullRequestChecks(runCommand, { workingDirectory, ...commit }),
        runFailedChecksAgain: async (urls) =>
          await rerunGithubFailedJobs(runCommand, { workingDirectory, urls }),
        wait,
      }).execute(request),
    publishFailedChecks: async (request) =>
      await new PublishFailedChecks({
        readLog: async (failure) =>
          await readGithubCheckLog(runCommand, { workingDirectory, ...failure }),
        commentOnPullRequest,
        readConversation,
      }).execute(request),
    pullBranch: async (request) => await pullGitBranch(runCommand, request),
    collectFeedback: async (request) =>
      await new CollectFeedback(readConversation).execute(request),
    resolveReviewThread,
    recordRunOutcome: async (outcome) => appendToRunLog(`${state}/logs`, outcome),
    createWorkflow: (planned) => createPlannedMastraWorkflow(planned),
  })
  const runnable = {
    'start-implementation': built.startImplementation,
    'review-pull-request': built.reviewPullRequest,
    'address-pull-request-feedback': built.addressPullRequestFeedback,
  }
  const workflows = { ...runnable, 'review-cycle': built.reviewCycle }
  const scorers = await Promise.all(
    Object.values(workflows).map(async (workflow) => await workflow.listScorers()),
  )
  return {
    mastra: createMastraInstance({
      storage: mastraStorage.storage,
      logFilePath: `${state}/mastra-logs.jsonl`,
      agents,
      workflows,
      scorers: Object.fromEntries(scorers.flatMap((each) => Object.entries(each))),
    }),
    runnable,
    locksDirectory: `${state}/locks`,
    readHeadBranch: async (pullRequestNumber: number) =>
      (await readDetails(pullRequestNumber)).headBranch,
    reviewCycle: built.reviewCycle,
    worktreesDirectory: `${state}/worktrees`,
    setObservationalMemoryModel: mastraStorage.setObservationalMemoryModel,
  }
}
