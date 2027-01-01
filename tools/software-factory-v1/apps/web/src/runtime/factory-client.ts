import type {
  ExecutionRunSummary,
  RunReplyRequest,
  RunRequest,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'
import type {
  ChangeRequest,
  IssueTrackerAvailability,
  MilestoneTicketGroup,
  PlanOnGitHub,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type {
  AllEpicsBoard,
  ExecutionBoard,
  PlanningBoard,
  PlanningBoardGrouping,
  ShippedArchive,
} from '@software-factory/kanban-boards-published-language'
import type {
  AgentEditNoticeSnapshot,
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  DocumentStatus,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningQuestionAnswer,
  PlanningStage,
  PlanningStageQuestions,
  PlanningStageRailRow,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'

/** @riviere-role ui-client */
export interface FactoryEpicWorkspaceData {
  readonly epic: EpicSnapshot
  readonly stageRail: readonly PlanningStageRailRow[]
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/** @riviere-role ui-client */
export interface FactoryMilestoneTicketsData {
  readonly epicSlug: string
  readonly deliveryPlan: 'present' | 'missing'
  readonly availability: IssueTrackerAvailability
  readonly milestones: readonly MilestoneTicketGroup[]
  readonly unassignedTickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
}

/** @riviere-role ui-client */
export type FactoryDocumentWriteOutcome =
  | {
      readonly status: 'saved'
      readonly document: PlanningDocumentSnapshot
      readonly detachedThreadIds: readonly string[]
    }
  | {
      readonly status: 'conflict'
    }

/** @riviere-role ui-client */
export interface FactoryWriteDocumentPayload {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly markdown: string
  readonly expectedRevision: string
  readonly status?: DocumentStatus | undefined
}

/** @riviere-role ui-client */
export interface FactoryCreateEpicPayload {
  readonly title: string
  readonly summary: string
  readonly slug?: string | undefined
}

/** @riviere-role ui-client */
export interface FactoryTransitionStagePayload {
  readonly epicSlug: string
  readonly action: 'approve-draft' | 'return-to-stage' | 'ship'
  readonly targetStage?: PlanningStage | undefined
  readonly readRevision?: string | undefined
}

/** @riviere-role ui-client */
export interface FactoryCreateThreadPayload {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly anchor: TextPassageAnchor
  readonly body: string
}

/** @riviere-role ui-client */
export interface FactoryRuntimeReport {
  readonly environment: 'sandbox' | 'repository'
  readonly readOnly: boolean
  readonly agentMode: 'connected' | 'pi'
  readonly agentLastSeenAt: string | null
}

/** @riviere-role ui-client */
export interface FactoryStartedRun {
  /** What the person has to do because it failed after the run started. */
  readonly notice?: string | undefined
}

/** @riviere-role ui-client */
export interface FactoryClient {
  readonly runtimeMode: 'local' | 'bff'
  readonly sourceLabel: string
  getAllEpicsBoard(): Promise<AllEpicsBoard>
  getPlanningBoard(grouping: PlanningBoardGrouping): Promise<PlanningBoard>
  getExecutionBoard(epicSlug?: string): Promise<ExecutionBoard>
  listExecutionRuns(epicSlug?: string): Promise<readonly ExecutionRunSummary[]>
  getShippedArchive(): Promise<ShippedArchive>
  getInbox(): Promise<InboxSnapshot>
  getEpicWorkspace(epicSlug: string): Promise<FactoryEpicWorkspaceData>
  readPlanningDocument(
    epicSlug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot>
  getMilestoneTickets(epicSlug: string): Promise<FactoryMilestoneTicketsData>
  getPlanOnGitHub(epicSlug: string): Promise<PlanOnGitHub>
  /** Opens a pull request with the plan, or updates the one that is open. */
  putPlanOnGitHub(epicSlug: string): Promise<void>
  getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null>
  getRunToolCalls(runId: string): Promise<RunToolCalls | null>
  getRunTranscripts(runId: string, agentId?: string): Promise<RunTranscripts | null>
  /** The models that the factory has a key for, such as "anthropic/claude-sonnet-4-6". */
  listModels(): Promise<readonly string[]>
  startRun(request: RunRequest): Promise<FactoryStartedRun>
  replyToRun(request: RunReplyRequest): Promise<void>
  createEpic(payload: FactoryCreateEpicPayload): Promise<EpicSnapshot>
  writeDocument(payload: FactoryWriteDocumentPayload): Promise<FactoryDocumentWriteOutcome>
  transitionEpicStage(payload: FactoryTransitionStagePayload): Promise<EpicSnapshot>
  createCommentThread(payload: FactoryCreateThreadPayload): Promise<CommentThreadSnapshot>
  replyToCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
    readonly body: string
  }): Promise<CommentThreadSnapshot>
  resolveCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot>
  markCommentThreadRead(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot>
  reopenCommentThread(input: {
    readonly epicSlug: string
    readonly threadId: string
  }): Promise<CommentThreadSnapshot>
  sendPlanningStageAnswers(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
    readonly answers: readonly PlanningQuestionAnswer[]
  }): Promise<PlanningStageQuestions>
  acknowledgeAgentEdit(input: {
    readonly epicSlug: string
    readonly noticeId: string
  }): Promise<AgentEditNoticeSnapshot>
  notifyAgent(input: {
    readonly epicSlug: string
    readonly stage: PlanningStage
  }): Promise<readonly AgentRequestSnapshot[]>
  getRuntimeReport?: (() => Promise<FactoryRuntimeReport>) | undefined
  resetDemoData?: (() => Promise<void>) | undefined
  subscribe?: ((listener: (eventName: string) => void) => () => void) | undefined
}
