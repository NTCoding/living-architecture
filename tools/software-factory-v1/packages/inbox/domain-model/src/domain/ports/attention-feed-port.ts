import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'

/**
 * @riviere-role domain-port
 * @riviere-role-justification Abstracts reading cross-subdomain summaries needed to prioritize the director inbox without coupling to external storage or GitHub adapters.
 */
export interface AttentionFeedPort {
  listEpicSummaries(): Promise<readonly EpicSummary[]>
  listExecutionRuns(): Promise<readonly ExecutionRunSummary[]>
  listOpenThreads(): Promise<readonly CommentThreadSnapshot[]>
  listUnreadAgentEdits(): Promise<readonly AgentEditNoticeSnapshot[]>
  listOpenChangeRequests(ticketNumbers: readonly number[]): Promise<readonly ChangeRequest[]>
}
