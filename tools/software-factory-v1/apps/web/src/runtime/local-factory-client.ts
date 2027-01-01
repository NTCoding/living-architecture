import {
  ExecutionTelemetryLoader,
  GetRunSpansAndTokens,
  GetRunToolCalls,
  GetRunTranscripts,
  InMemoryTelemetryStorageClient,
  ListExecutionRuns,
  RecordedRunLoader,
  type TelemetryFixtureSeed,
} from '@software-factory/execution-telemetry-use-cases'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'
import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import { AttentionFeedLoader, GetInbox } from '@software-factory/inbox-use-cases'
import {
  createCanonicalIssueFixtures,
  GetEpicMilestoneTickets,
  GitHubCliClient,
  GitHubCliIssueTrackerLoader,
  StandInGh,
  type StandInGhRecords,
} from '@software-factory/issue-tracking-use-cases'
import type {
  AllEpicsBoard,
  ExecutionBoard,
  PlanningBoard,
  PlanningBoardGrouping,
  ShippedArchive,
} from '@software-factory/kanban-boards-published-language'
import {
  BoardSourceLoader,
  GetAllEpicsBoard,
  GetExecutionBoard,
  GetPlanningBoard,
  GetShippedArchive,
  TicketsToBuildLoader,
} from '@software-factory/kanban-boards-use-cases'
import type {
  AgentEditNoticeSnapshot,
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import {
  AcknowledgeAgentEdit,
  AgentEditListLoader,
  CommentThreadListLoader,
  CreateCommentThread,
  CreateEpic,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicDeliveryPlan,
  GetEpicWorkspace,
  type KeyValueStorage,
  ListAgentEdits,
  ListCommentThreads,
  ListEpics,
  LocalStoragePlanningStorageClient,
  MarkCommentThreadRead,
  NotifyAgentOfDocumentEdits,
  PlanningDocumentLoader,
  ReadPlanningDocument,
  ReopenCommentThread,
  ReplyToCommentThread,
  ResolveCommentThread,
  SendPlanningStageAnswers,
  TransitionEpicStage,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import type {
  FactoryClient,
  FactoryCreateEpicPayload,
  FactoryCreateThreadPayload,
  FactoryDocumentWriteOutcome,
  FactoryEpicWorkspaceData,
  FactoryMilestoneTicketsData,
  FactoryStartedRun,
  FactoryTransitionStagePayload,
  FactoryWriteDocumentPayload,
} from './factory-client'

/** @riviere-role ui-client */
export interface LocalFactoryClientOptions {
  readonly storage: KeyValueStorage
  readonly issueSeed?: StandInGhRecords | undefined
  readonly telemetrySeed?: TelemetryFixtureSeed | undefined
}

class DemoWithoutRunsError extends Error {
  constructor() {
    super('The demo in the browser builds nothing. Start the factory on your computer to build.')
    this.name = 'DemoWithoutRunsError'
  }
}

class DemoWithoutPullRequestsError extends Error {
  constructor() {
    super(
      'The demo in the browser opens no pull requests. Start the factory on your computer to open one.',
    )
    this.name = 'DemoWithoutPullRequestsError'
  }
}

function createMemoryFallbackStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

/** @riviere-role ui-client */
export function resolveBrowserStorage(): KeyValueStorage {
  if (typeof globalThis.localStorage !== 'undefined') {
    return globalThis.localStorage
  }
  return createMemoryFallbackStorage()
}

/** @riviere-role ui-client */
export class LocalFactoryClient implements FactoryClient {
  readonly runtimeMode = 'local' as const
  readonly sourceLabel = 'localStorage (canonical fixtures)'

  private readonly planningStorage: LocalStoragePlanningStorageClient
  private readonly epicRepository: EpicRepository
  private readonly epicListLoader: EpicListLoader
  private readonly epicWorkspaceLoader: EpicWorkspaceLoader
  private readonly documentLoader: PlanningDocumentLoader
  private readonly threadListLoader: CommentThreadListLoader
  private readonly issueTracker: GitHubCliIssueTrackerLoader
  private readonly executionTelemetryLoader: ExecutionTelemetryLoader
  private readonly recordedRunLoader: RecordedRunLoader
  private readonly boardLoader: BoardSourceLoader
  private readonly ticketsToBuildLoader: TicketsToBuildLoader
  private readonly attentionFeedLoader: AttentionFeedLoader

  constructor(options: LocalFactoryClientOptions) {
    this.planningStorage = new LocalStoragePlanningStorageClient(options.storage)
    this.epicRepository = new EpicRepository(this.planningStorage)
    this.epicListLoader = new EpicListLoader(this.planningStorage)
    this.epicWorkspaceLoader = new EpicWorkspaceLoader(this.planningStorage)
    this.documentLoader = new PlanningDocumentLoader(this.planningStorage)
    this.threadListLoader = new CommentThreadListLoader(this.planningStorage)
    this.issueTracker = new GitHubCliIssueTrackerLoader(
      new GitHubCliClient(
        StandInGh.fromRecords(options.issueSeed ?? createCanonicalIssueFixtures()),
        { cacheTtlMilliseconds: 0 },
      ),
    )
    const telemetryStorage = new InMemoryTelemetryStorageClient(options.telemetrySeed)
    this.executionTelemetryLoader = new ExecutionTelemetryLoader({
      listRunSummaries: () => telemetryStorage.listRunSummaries(),
    })
    this.recordedRunLoader = new RecordedRunLoader(telemetryStorage)

    this.boardLoader = new BoardSourceLoader({
      listEpicSummaries: async () => (await new ListEpics(this.epicListLoader).execute({})).epics,
      listExecutionRuns: async () =>
        (await new ListExecutionRuns(this.executionTelemetryLoader).execute({})).runs,
      listTicketsByNumbers: async (numbers) =>
        (await this.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      listChangeRequestsForTickets: async (numbers) =>
        (await this.issueTracker.loadChangeRequestsForTickets(numbers)).changeRequests,
    })

    this.ticketsToBuildLoader = new TicketsToBuildLoader({
      listEpicSummaries: async () => (await new ListEpics(this.epicListLoader).execute({})).epics,
      listDeliverables: async (epicSlug) => {
        const plan = await new GetEpicDeliveryPlan(this.epicWorkspaceLoader).execute({ epicSlug })
        return (plan.plannedMilestones ?? []).flatMap((milestone) => milestone.deliverables)
      },
      listOpenTickets: async () => (await this.issueTracker.loadOpenTickets()).tickets,
      listChangeRequestsForTickets: async (numbers) =>
        (await this.issueTracker.loadChangeRequestsForTickets(numbers)).changeRequests,
    })

    this.attentionFeedLoader = new AttentionFeedLoader({
      listEpicSummaries: async () => (await new ListEpics(this.epicListLoader).execute({})).epics,
      listExecutionRuns: async () =>
        (await new ListExecutionRuns(this.executionTelemetryLoader).execute({})).runs,
      listOpenThreads: async () =>
        (await new ListCommentThreads(this.threadListLoader).execute({ status: 'open' })).threads,
      listUnreadAgentEdits: async () =>
        (
          await new ListAgentEdits(new AgentEditListLoader(this.planningStorage)).execute({
            acknowledged: false,
          })
        ).agentEdits,
      listOpenChangeRequests: async () =>
        (await this.issueTracker.loadOpenChangeRequests()).changeRequests,
    })
  }

  async getAllEpicsBoard(): Promise<AllEpicsBoard> {
    const result = await new GetAllEpicsBoard(this.boardLoader).execute({})
    return result.board
  }

  async getPlanningBoard(grouping: PlanningBoardGrouping): Promise<PlanningBoard> {
    const result = await new GetPlanningBoard(this.boardLoader).execute({ grouping })
    return result.board
  }

  async getExecutionBoard(epicSlug?: string): Promise<ExecutionBoard> {
    const result = await new GetExecutionBoard(this.boardLoader, this.ticketsToBuildLoader).execute(
      epicSlug === undefined ? {} : { epicSlug },
    )
    return result.board
  }

  async listExecutionRuns(epicSlug?: string): Promise<readonly ExecutionRunSummary[]> {
    const result = await new ListExecutionRuns(this.executionTelemetryLoader).execute(
      epicSlug === undefined ? {} : { epicSlug },
    )
    return result.runs
  }

  async getShippedArchive(): Promise<ShippedArchive> {
    const result = await new GetShippedArchive(this.boardLoader).execute({})
    return result.archive
  }

  async getInbox(): Promise<InboxSnapshot> {
    const result = await new GetInbox(this.attentionFeedLoader).execute({})
    return result.inbox
  }

  async getEpicWorkspace(epicSlug: string): Promise<FactoryEpicWorkspaceData> {
    return new GetEpicWorkspace(this.epicWorkspaceLoader).execute({ epicSlug })
  }

  async sendPlanningStageAnswers(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
    readonly answers: readonly PlanningQuestionAnswer[]
  }): Promise<PlanningStageQuestions> {
    const result = await new SendPlanningStageAnswers(this.epicRepository).execute(input)
    return result.stageQuestions
  }

  async readPlanningDocument(
    epicSlug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot> {
    const result = await new ReadPlanningDocument(this.documentLoader).execute({
      epicSlug,
      docType,
    })
    return result.document
  }

  async getMilestoneTickets(epicSlug: string): Promise<FactoryMilestoneTicketsData> {
    const plan = await new GetEpicDeliveryPlan(this.epicWorkspaceLoader).execute({ epicSlug })
    const result = await new GetEpicMilestoneTickets(this.issueTracker).execute(plan)
    return {
      epicSlug: result.epicSlug,
      deliveryPlan: result.deliveryPlan,
      availability: result.availability,
      milestones: result.milestones,
      unassignedTickets: result.unassignedTickets,
      changeRequests: result.changeRequests,
    }
  }

  getPlanOnGitHub(): Promise<PlanOnGitHub> {
    return Promise.resolve({ status: 'missing' })
  }

  putPlanOnGitHub(): Promise<void> {
    return Promise.reject(new DemoWithoutPullRequestsError())
  }

  async getRunSpansAndTokens(runId: string) {
    const result = await new GetRunSpansAndTokens(this.recordedRunLoader).execute({ runId })
    return result.spansAndTokens
  }

  async getRunToolCalls(runId: string) {
    const result = await new GetRunToolCalls(this.recordedRunLoader).execute({ runId })
    return result.toolCalls
  }

  async getRunTranscripts(runId: string, agentId?: string) {
    const result = await new GetRunTranscripts(this.recordedRunLoader).execute(
      agentId === undefined ? { runId } : { runId, agentId },
    )
    return result.transcripts
  }

  listModels(): Promise<readonly string[]> {
    return Promise.reject(new DemoWithoutRunsError())
  }

  startRun(): Promise<FactoryStartedRun> {
    return Promise.reject(new DemoWithoutRunsError())
  }

  replyToRun(): Promise<void> {
    return Promise.reject(new DemoWithoutRunsError())
  }

  async createEpic(payload: FactoryCreateEpicPayload): Promise<EpicSnapshot> {
    const result = await new CreateEpic(this.epicRepository).execute({
      title: payload.title,
      summary: payload.summary,
      ...(payload.slug === undefined ? {} : { slug: payload.slug }),
    })
    return result.epic
  }

  async writeDocument(payload: FactoryWriteDocumentPayload): Promise<FactoryDocumentWriteOutcome> {
    try {
      const result = await new WritePlanningDocument(this.epicRepository).execute({
        epicSlug: payload.epicSlug,
        docType: payload.docType,
        markdown: payload.markdown,
        expectedRevision: payload.expectedRevision,
        ...(payload.status === undefined ? {} : { status: payload.status }),
      })
      return {
        status: 'saved',
        document: result.document,
        detachedThreadIds: result.detachedThreadIds,
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'DocumentRevisionConflictError') {
        return {
          status: 'conflict',
        }
      }
      throw error
    }
  }

  async transitionEpicStage(payload: FactoryTransitionStagePayload): Promise<EpicSnapshot> {
    const result = await new TransitionEpicStage(this.epicRepository).execute({
      epicSlug: payload.epicSlug,
      action: payload.action,
      ...(payload.targetStage === undefined ? {} : { targetStage: payload.targetStage }),
      readRevision: payload.readRevision,
    })
    return result.epic
  }

  async createCommentThread(payload: FactoryCreateThreadPayload): Promise<CommentThreadSnapshot> {
    const result = await new CreateCommentThread(this.epicRepository).execute({
      epicSlug: payload.epicSlug,
      docType: payload.docType,
      anchor: payload.anchor,
      body: payload.body,
    })
    return result.thread
  }

  async replyToCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
    readonly body: string
  }): Promise<CommentThreadSnapshot> {
    const result = await new ReplyToCommentThread(this.epicRepository).execute({
      epicSlug: input.epicSlug,
      threadId: input.threadId,
      body: input.body,
      author: 'human',
    })
    return result.thread
  }

  async resolveCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot> {
    const result = await new ResolveCommentThread(this.epicRepository).execute(input)
    return result.thread
  }

  async markCommentThreadRead(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot> {
    const result = await new MarkCommentThreadRead(this.epicRepository).execute(input)
    return result.thread
  }

  async reopenCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot> {
    const result = await new ReopenCommentThread(this.epicRepository).execute(input)
    return result.thread
  }

  async acknowledgeAgentEdit(input: {
    readonly epicSlug: string
    readonly noticeId: string
  }): Promise<AgentEditNoticeSnapshot> {
    const result = await new AcknowledgeAgentEdit(this.epicRepository).execute(input)
    return result.notice
  }

  async notifyAgent(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
  }): Promise<readonly AgentRequestSnapshot[]> {
    const result = await new NotifyAgentOfDocumentEdits(this.epicRepository).execute(input)
    return result.agentRequests
  }

  async resetDemoData(): Promise<void> {
    this.planningStorage.resetToFixtures()
  }
}
