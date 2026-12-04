import { serveStatic } from '@hono/node-server/serve-static'
import { GetInbox } from '@software-factory/inbox-use-cases'
import {
  FixtureIssueTrackerAdapter,
  GetEpicMilestoneTickets,
  GitHubCliClient,
  GitHubCliIssueTrackerAdapter,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  JsonFileIssueTrackerAdapter,
} from '@software-factory/issue-tracking-use-cases/node'
import {
  GetAllEpicsBoard,
  GetExecutionBoard,
  GetPlanningBoard,
  GetShippedArchive,
} from '@software-factory/kanban-boards-use-cases'
import {
  AcknowledgeAgentEdit,
  CommentThreadListLoader,
  CompleteAgentRequest,
  CreateCommentThread,
  CreateEpic,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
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
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import {
  GetRunSpansAndTokens,
  GetRunToolCalls,
  GetRunTranscripts,
  ListExecutionRuns,
} from '@software-factory/execution-telemetry-use-cases'
import {
  MastraSqliteClient,
  MastraSqliteTelemetryAdapter,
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
import { LiveBoardSourceAdapter } from '../features/boards/adapters/live-board-source/live-board-source-adapter'
import {
  createReadDocumentEntrypoint,
  createWriteDocumentEntrypoint,
} from '../features/documents/entrypoint/documents/entrypoint'
import { createNotifyAgentEntrypoint } from '../features/documents/entrypoint/documents/notify-agent-entrypoint'
import {
  createCreateEpicEntrypoint,
  createEpicDetailEntrypoint,
  createEpicStageEntrypoint,
} from '../features/epics/entrypoint/epics/entrypoint'
import { AttributedTelemetryAdapter } from '../features/execution/adapters/telemetry-attribution/attributed-telemetry-adapter'
import { createEventsEntrypoint } from '../features/events/entrypoint/events/entrypoint'
import { LiveAttentionFeedAdapter } from '../features/inbox/adapters/live-attention-feed/live-attention-feed-adapter'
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
import { readAgentLastSeenAt } from '../infra/external-clients/agent-presence/agent-presence-file-client'
import { ChangeRequestRefresher } from '../infra/external-clients/change-request-refresh/change-request-refresher'
import { FactoryChangeWatcher } from '../infra/external-clients/factory-changes/factory-change-watcher'
import type { parseFactoryServerOptions } from './factory-server-options'

type FactoryServerOptions = Extract<
  ReturnType<typeof parseFactoryServerOptions>,
  { readonly ok: true }
>['options']

type FactoryIssueTracker =
  | GitHubCliIssueTrackerAdapter
  | FixtureIssueTrackerAdapter
  | JsonFileIssueTrackerAdapter

const CHANGE_REQUEST_REFRESH_INTERVAL_MILLISECONDS = 60_000
const CHANGE_REQUEST_CACHE_LIFETIME_MILLISECONDS = 2 * CHANGE_REQUEST_REFRESH_INTERVAL_MILLISECONDS

interface RunningFactory {
  readonly app: Hono
  readonly watcher: FactoryChangeWatcher
  readonly changeRequestRefresher: ChangeRequestRefresher | undefined
}

interface ComposedIssueTracker {
  readonly issueTracker: FactoryIssueTracker
  readonly changeRequestRefresher: ChangeRequestRefresher | undefined
}

function composeGithubIssueTracker(): ComposedIssueTracker {
  const issueTracker = new GitHubCliIssueTrackerAdapter(
    new GitHubCliClient(createGhCommandRunner(), {
      cacheTtlMilliseconds: CHANGE_REQUEST_CACHE_LIFETIME_MILLISECONDS,
    }),
  )
  return {
    issueTracker,
    changeRequestRefresher: new ChangeRequestRefresher(issueTracker, {
      intervalMilliseconds: CHANGE_REQUEST_REFRESH_INTERVAL_MILLISECONDS,
    }),
  }
}

function composeIssueTracker(options: FactoryServerOptions): ComposedIssueTracker {
  if (options.issueTracker !== 'fixture') {
    return composeGithubIssueTracker()
  }
  return {
    issueTracker:
      options.issuesFilePath === undefined
        ? new FixtureIssueTrackerAdapter()
        : new JsonFileIssueTrackerAdapter(options.issuesFilePath),
    changeRequestRefresher: undefined,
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
  const { issueTracker, changeRequestRefresher } = composeIssueTracker(options)
  const telemetry = new AttributedTelemetryAdapter(
    new MastraSqliteTelemetryAdapter(new MastraSqliteClient(options.telemetryDatabasePath)),
    listEpics,
    issueTracker,
  )
  const listExecutionRuns = new ListExecutionRuns(telemetry)
  const boardSource = new LiveBoardSourceAdapter(listEpics, listExecutionRuns, issueTracker)
  const attentionFeed = new LiveAttentionFeedAdapter(
    listEpics,
    new ListCommentThreads(threadListLoader),
    epicWorkspaceLoader,
    listExecutionRuns,
    issueTracker,
  )
  const watcher = new FactoryChangeWatcher({
    planningDirectory: options.artifactsDirectory,
    telemetryDatabasePath: options.telemetryDatabasePath,
  })
  const boards = {
    getAllEpicsBoard: new GetAllEpicsBoard(boardSource),
    getPlanningBoard: new GetPlanningBoard(boardSource),
    getExecutionBoard: new GetExecutionBoard(boardSource),
    getShippedArchive: new GetShippedArchive(boardSource),
  }
  const app = new Hono()

  app.get('/api/boards/all-epics', createAllEpicsBoardEntrypoint(boards))
  app.get('/api/boards/planning', createPlanningBoardEntrypoint(boards))
  app.get('/api/boards/execution', createExecutionBoardEntrypoint(boards))
  app.get('/api/boards/shipped', createShippedArchiveEntrypoint(boards))
  app.get('/api/inbox', createInboxEntrypoint({ getInbox: new GetInbox(attentionFeed) }))
  app.get('/api/events', createEventsEntrypoint({ watcher }))
  const environment =
    options.issueTracker === 'fixture' || options.artifactsDirectory.includes('.test-sandbox')
      ? 'sandbox'
      : 'repository'
  app.get('/api/runtime', (context) =>
    createRuntimeEntrypoint({
      environment,
      readOnly: options.readOnly,
      agentMode: options.agentMode,
      agentLastSeenAt: readAgentLastSeenAt(options.agentPresenceFilePath),
    })(context),
  )
  app.use('/api/epics/*', async (context, next) => {
    await next()
    if (context.req.method !== 'GET' && context.res.status < 400) {
      watcher.notifyPlanningChanged()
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
    epicListLoader,
    epicWorkspaceLoader,
    documentLoader,
    threadListLoader,
    issueTracker,
  )
  registerRunRoutes(app, telemetry, listExecutionRuns)
  app.use('*', serveStatic({ root: options.webDistDirectory }))
  app.get('*', serveStatic({ root: options.webDistDirectory, path: 'index.html' }))
  return { app, watcher, changeRequestRefresher }
}

function registerEpicRoutes(
  app: Hono,
  options: FactoryServerOptions,
  epics: EpicRepository,
  epicListLoader: EpicListLoader,
  epicWorkspaceLoader: EpicWorkspaceLoader,
  documentLoader: PlanningDocumentLoader,
  threadListLoader: CommentThreadListLoader,
  issueTracker: FactoryIssueTracker,
): void {
  app.post(
    '/api/epics',
    createCreateEpicEntrypoint({
      getEpicWorkspace: new GetEpicWorkspace(epicWorkspaceLoader),
      createEpic: new CreateEpic(epics, epicListLoader),
      transitionEpicStage: new TransitionEpicStage(epics),
      readOnly: options.readOnly,
    }),
  )
  app.get(
    '/api/epics/:slug',
    createEpicDetailEntrypoint({
      getEpicWorkspace: new GetEpicWorkspace(epicWorkspaceLoader),
      createEpic: new CreateEpic(epics, epicListLoader),
      transitionEpicStage: new TransitionEpicStage(epics),
      readOnly: options.readOnly,
    }),
  )
  app.post(
    '/api/epics/:slug/stage',
    createEpicStageEntrypoint({
      getEpicWorkspace: new GetEpicWorkspace(epicWorkspaceLoader),
      createEpic: new CreateEpic(epics, epicListLoader),
      transitionEpicStage: new TransitionEpicStage(epics),
      readOnly: options.readOnly,
    }),
  )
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
      epicWorkspaceLoader,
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
  telemetry: AttributedTelemetryAdapter,
  listExecutionRuns: ListExecutionRuns,
): void {
  const runs = {
    listExecutionRuns,
    getRunSpansAndTokens: new GetRunSpansAndTokens(telemetry),
    getRunToolCalls: new GetRunToolCalls(telemetry),
    getRunTranscripts: new GetRunTranscripts(telemetry),
  }
  app.get('/api/runs', createRunsListEntrypoint(runs))
  app.get('/api/runs/:runId/spans', createRunSpansEntrypoint(runs))
  app.get('/api/runs/:runId/tool-calls', createRunToolCallsEntrypoint(runs))
  app.get('/api/runs/:runId/transcripts', createRunTranscriptsEntrypoint(runs))
}
