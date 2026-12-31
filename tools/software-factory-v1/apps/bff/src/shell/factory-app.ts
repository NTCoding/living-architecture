import { serveStatic } from '@hono/node-server/serve-static'
import {
  createCanonicalIssueFixtures,
  GetEpicMilestoneTickets,
  GitHubCliClient,
  GitHubCliIssueTrackerLoader,
  StandInGh,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  StandInGhJsonFile,
} from '@software-factory/issue-tracking-use-cases/node'
import {
  AcknowledgeAgentEdit,
  CommentThreadListLoader,
  CompleteAgentRequest,
  CreateCommentThread,
  CreateEpic,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetAgentLastSeen,
  GetEpicDeliveryPlan,
  GetEpicWorkspace,
  ListCommentThreads,
  ListEpics,
  ListPendingAgentWork,
  MarkCommentThreadRead,
  NotifyAgentOfDocumentEdits,
  PlanningDocumentLoader,
  PublishPlanningStageQuestions,
  ReadPlanningDocument,
  ReopenCommentThread,
  ReplyToCommentThread,
  ResolveCommentThread,
  SendPlanningStageAnswers,
  TransitionEpicStage,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import {
  AgentLastSeenLoader,
  GitFilesystemPlanningStorageClient,
} from '@software-factory/planning-use-cases/node'
import { RecordedRunLoader } from '@software-factory/execution-telemetry-use-cases'
import {
  MastraSqliteClient,
  MastraSqliteTelemetryStorageClient,
} from '@software-factory/execution-telemetry-use-cases/node'
import { Hono } from 'hono'
import { createAcknowledgeAgentEditEntrypoint } from '../features/agent-edits/entrypoint/agent-edits/entrypoint'
import {
  createAgentWaitEntrypoint,
  createCompleteAgentRequestEntrypoint,
} from '../features/agent/entrypoint/agent/entrypoint'
import {
  createAllEpicsBoardEntrypoint,
  createExecutionBoardEntrypoint,
  createPlanningBoardEntrypoint,
  createShippedArchiveEntrypoint,
} from '../features/boards/entrypoint/boards/entrypoint'
import {
  createReadDocumentEntrypoint,
  createWriteDocumentEntrypoint,
} from '../features/documents/entrypoint/documents/entrypoint'
import { createNotifyAgentEntrypoint } from '../features/documents/entrypoint/documents/notify-agent-entrypoint'
import {
  createCreateEpicEntrypoint,
  createEpicDetailEntrypoint,
  createEpicStageEntrypoint,
  type EpicsEntrypointInput,
} from '../features/epics/entrypoint/epics/entrypoint'
import { createEventsEntrypoint } from '../features/events/entrypoint/events/entrypoint'
import { createInboxEntrypoint } from '../features/inbox/entrypoint/inbox/entrypoint'
import {
  createRunSpansEntrypoint,
  createRunToolCallsEntrypoint,
  createRunTranscriptsEntrypoint,
  createRunsListEntrypoint,
} from '../features/runs/entrypoint/runs/entrypoint'
import { createSendStageAnswersEntrypoint } from '../features/questions/entrypoint/questions/entrypoint'
import { createPublishStageQuestionsEntrypoint } from '../features/questions/entrypoint/questions/publish-questions-entrypoint'
import { createRuntimeEntrypoint } from '../features/runtime/entrypoint/runtime/entrypoint'
import {
  createThreadCreateEntrypoint,
  createThreadReopenEntrypoint,
  createThreadReplyEntrypoint,
  createThreadResolveEntrypoint,
  createThreadsListEntrypoint,
} from '../features/threads/entrypoint/threads/entrypoint'
import { createThreadReadEntrypoint } from '../features/threads/entrypoint/threads/thread-read-entrypoint'
import { createTicketsEntrypoint } from '../features/tickets/entrypoint/tickets/entrypoint'
import { NodeFsWatcher } from '../infra/external-clients/node-fs-watcher/node-fs-watcher'
import type { parseFactoryServerOptions } from './factory-server-options'

type FactoryServerOptions = Extract<
  ReturnType<typeof parseFactoryServerOptions>,
  { readonly ok: true }
>['options']

const GITHUB_CLI_CACHE_TTL_MILLISECONDS = 120_000

interface RunningFactory {
  readonly app: Hono
  readonly watcher: NodeFsWatcher
  readonly githubCli: GitHubCliClient | undefined
}

interface ComposedIssueTracker {
  readonly issueTracker: GitHubCliIssueTrackerLoader
  readonly closeMilestone: EpicsEntrypointInput['closeMilestone']
  readonly githubCli: GitHubCliClient | undefined
}

async function closeMilestoneOn(
  githubCli: GitHubCliClient,
  title: string | undefined,
): ReturnType<EpicsEntrypointInput['closeMilestone']> {
  if (title === undefined) {
    return {}
  }
  try {
    await githubCli.closeMilestone(title)
    return {}
  } catch (error) {
    return {
      leftOpen: `Its GitHub milestone "${title}" is still open, so close it on GitHub. ${String(error)}`,
    }
  }
}

function composeGithubIssueTracker(): ComposedIssueTracker {
  const githubCli = new GitHubCliClient(createGhCommandRunner(), {
    cacheTtlMilliseconds: GITHUB_CLI_CACHE_TTL_MILLISECONDS,
  })
  return {
    issueTracker: new GitHubCliIssueTrackerLoader(githubCli),
    closeMilestone: (title) => closeMilestoneOn(githubCli, title),
    githubCli,
  }
}

function standInGhOf(issuesFilePath: string | undefined): StandInGh {
  const issues = createCanonicalIssueFixtures()
  return issuesFilePath === undefined
    ? StandInGh.fromRecords(issues)
    : new StandInGh(new StandInGhJsonFile(issuesFilePath, issues))
}

function composeIssueTracker(options: FactoryServerOptions): ComposedIssueTracker {
  if (options.issueTracker !== 'fixture') {
    return composeGithubIssueTracker()
  }
  const standIn = new GitHubCliClient(standInGhOf(options.issuesFilePath), {
    cacheTtlMilliseconds: 0,
  })
  return {
    issueTracker: new GitHubCliIssueTrackerLoader(standIn),
    closeMilestone: (title) => closeMilestoneOn(standIn, title),
    githubCli: undefined,
  }
}

/** @riviere-role main */
export function createFactoryApp(options: FactoryServerOptions): RunningFactory {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: options.artifactsDirectory,
  })
  const epics = new EpicRepository(storage)
  const epicListLoader = new EpicListLoader(storage)
  const epicWorkspaceLoader = new EpicWorkspaceLoader(storage)
  const documentLoader = new PlanningDocumentLoader(storage)
  const threadListLoader = new CommentThreadListLoader(storage)
  const listEpics = new ListEpics(epicListLoader)
  const { issueTracker, closeMilestone, githubCli } = composeIssueTracker(options)
  const telemetry = new RecordedRunLoader(
    new MastraSqliteTelemetryStorageClient(new MastraSqliteClient(options.telemetryDatabasePath)),
  )
  const watcher = new NodeFsWatcher({
    directoryPath: options.artifactsDirectory,
    polledFilePath: options.telemetryDatabasePath,
  })
  const boards = {
    listEpics,
    telemetry,
    issueTracker,
  }
  const app = new Hono()

  app.get('/api/boards/all-epics', createAllEpicsBoardEntrypoint(boards))
  app.get('/api/boards/planning', createPlanningBoardEntrypoint(boards))
  app.get('/api/boards/execution', createExecutionBoardEntrypoint(boards))
  app.get('/api/boards/shipped', createShippedArchiveEntrypoint(boards))
  app.get(
    '/api/inbox',
    createInboxEntrypoint({
      listEpics,
      listCommentThreads: new ListCommentThreads(threadListLoader),
      epicWorkspaceLoader,
      telemetry,
      issueTracker,
    }),
  )
  app.get('/api/events', createEventsEntrypoint({ watcher }))
  const environment =
    options.issueTracker === 'fixture' || options.artifactsDirectory.includes('.test-sandbox')
      ? 'sandbox'
      : 'repository'
  app.get(
    '/api/runtime',
    createRuntimeEntrypoint({
      environment,
      readOnly: options.readOnly,
      agentMode: options.agentMode,
      getAgentLastSeen: new GetAgentLastSeen(new AgentLastSeenLoader()),
      agentPresenceFilePath: options.agentPresenceFilePath,
    }),
  )
  app.use('/api/epics/*', async (context, next) => {
    await next()
    if (context.req.method !== 'GET' && context.res.status < 400) {
      watcher.notifyDirectoryChanged()
    }
  })
  app.get(
    '/api/agent/wait',
    createAgentWaitEntrypoint({
      listPendingAgentWork: new ListPendingAgentWork(epicListLoader, epicWorkspaceLoader),
      watcher,
    }),
  )
  registerEpicRoutes(
    app,
    options,
    epics,
    epicWorkspaceLoader,
    documentLoader,
    threadListLoader,
    issueTracker,
    closeMilestone,
  )
  registerRunRoutes(app, telemetry, listEpics, issueTracker)
  app.use('*', serveStatic({ root: options.webDistDirectory }))
  app.get('*', serveStatic({ root: options.webDistDirectory, path: 'index.html' }))
  return { app, watcher, githubCli }
}

function registerEpicRoutes(
  app: Hono,
  options: FactoryServerOptions,
  epics: EpicRepository,
  epicWorkspaceLoader: EpicWorkspaceLoader,
  documentLoader: PlanningDocumentLoader,
  threadListLoader: CommentThreadListLoader,
  issueTracker: GitHubCliIssueTrackerLoader,
  closeMilestone: ComposedIssueTracker['closeMilestone'],
): void {
  const epicRoutes = {
    getEpicWorkspace: new GetEpicWorkspace(epicWorkspaceLoader),
    createEpic: new CreateEpic(epics),
    transitionEpicStage: new TransitionEpicStage(epics),
    closeMilestone,
    readOnly: options.readOnly,
  }
  app.post('/api/epics', createCreateEpicEntrypoint(epicRoutes))
  app.get('/api/epics/:slug', createEpicDetailEntrypoint(epicRoutes))
  app.post('/api/epics/:slug/stage', createEpicStageEntrypoint(epicRoutes))
  registerDocumentRoutes(app, options, epics, documentLoader)
  registerThreadRoutes(app, options, epics, threadListLoader)
  registerQuestionRoutes(app, options, epics)
  app.post(
    '/api/epics/:slug/agent-edits/:noticeId/acknowledge',
    createAcknowledgeAgentEditEntrypoint({
      acknowledgeAgentEdit: new AcknowledgeAgentEdit(epics),
      readOnly: options.readOnly,
    }),
  )
  app.get(
    '/api/epics/:slug/tickets',
    createTicketsEntrypoint({
      getEpicMilestoneTickets: new GetEpicMilestoneTickets(issueTracker),
      getEpicDeliveryPlan: new GetEpicDeliveryPlan(epicWorkspaceLoader),
    }),
  )
}

function registerQuestionRoutes(
  app: Hono,
  options: FactoryServerOptions,
  epics: EpicRepository,
): void {
  app.post(
    '/api/epics/:slug/questions/answers',
    createSendStageAnswersEntrypoint({
      sendPlanningStageAnswers: new SendPlanningStageAnswers(epics),
      readOnly: options.readOnly,
    }),
  )
  app.put(
    '/api/epics/:slug/questions/:stage',
    createPublishStageQuestionsEntrypoint({
      publishPlanningStageQuestions: new PublishPlanningStageQuestions(epics),
      readOnly: options.readOnly,
    }),
  )
  app.post(
    '/api/epics/:slug/agent-requests/complete',
    createCompleteAgentRequestEntrypoint({
      completeAgentRequest: new CompleteAgentRequest(epics),
      readOnly: options.readOnly,
    }),
  )
}

function registerDocumentRoutes(
  app: Hono,
  options: FactoryServerOptions,
  epics: EpicRepository,
  documentLoader: PlanningDocumentLoader,
): void {
  const documents = {
    readPlanningDocument: new ReadPlanningDocument(documentLoader),
    writePlanningDocument: new WritePlanningDocument(epics),
    readOnly: options.readOnly,
  }
  app.get('/api/epics/:slug/docs/:docType', createReadDocumentEntrypoint(documents))
  app.put('/api/epics/:slug/docs/:docType', createWriteDocumentEntrypoint(documents))
  app.post(
    '/api/epics/:slug/notify-agent',
    createNotifyAgentEntrypoint({
      notifyAgentOfDocumentEdits: new NotifyAgentOfDocumentEdits(epics),
      readOnly: options.readOnly,
    }),
  )
}

function registerThreadRoutes(
  app: Hono,
  options: FactoryServerOptions,
  epics: EpicRepository,
  threadListLoader: CommentThreadListLoader,
): void {
  const threads = {
    listCommentThreads: new ListCommentThreads(threadListLoader),
    createCommentThread: new CreateCommentThread(epics),
    replyToCommentThread: new ReplyToCommentThread(epics),
    resolveCommentThread: new ResolveCommentThread(epics),
    reopenCommentThread: new ReopenCommentThread(epics),
    markCommentThreadRead: new MarkCommentThreadRead(epics),
    readOnly: options.readOnly,
  }
  app.get('/api/epics/:slug/threads', createThreadsListEntrypoint(threads))
  app.post('/api/epics/:slug/threads', createThreadCreateEntrypoint(threads))
  app.post('/api/epics/:slug/threads/:threadId/replies', createThreadReplyEntrypoint(threads))
  app.post('/api/epics/:slug/threads/:threadId/resolve', createThreadResolveEntrypoint(threads))
  app.post('/api/epics/:slug/threads/:threadId/reopen', createThreadReopenEntrypoint(threads))
  app.post('/api/epics/:slug/threads/:threadId/read', createThreadReadEntrypoint(threads))
}

function registerRunRoutes(
  app: Hono,
  telemetry: RecordedRunLoader,
  listEpics: ListEpics,
  issueTracker: GitHubCliIssueTrackerLoader,
): void {
  const runs = {
    telemetry,
    listEpics,
    issueTracker,
  }
  app.get('/api/runs', createRunsListEntrypoint(runs))
  app.get('/api/runs/:runId/spans', createRunSpansEntrypoint(runs))
  app.get('/api/runs/:runId/tool-calls', createRunToolCallsEntrypoint(runs))
  app.get('/api/runs/:runId/transcripts', createRunTranscriptsEntrypoint(runs))
}
