import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model-value */
export interface AttentionFeedSnapshot {
  readonly epics: readonly EpicSummary[]
  readonly runs: readonly ExecutionRunSummary[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly changeRequests: readonly ChangeRequest[]
  readonly issueTrackerUnavailableReason?: string | undefined
}

/** @riviere-role query-model-value */
export interface AttentionFeedSources {
  listEpicSummaries(): Promise<readonly EpicSummary[]>
  listExecutionRuns(): Promise<readonly ExecutionRunSummary[]>
  listOpenThreads(): Promise<readonly CommentThreadSnapshot[]>
  listUnreadAgentEdits(): Promise<readonly AgentEditNoticeSnapshot[]>
  listOpenChangeRequests(ticketNumbers: readonly number[]): Promise<readonly ChangeRequest[]>
}
