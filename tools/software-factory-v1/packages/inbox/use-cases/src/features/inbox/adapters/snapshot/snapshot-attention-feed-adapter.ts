import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { AttentionFeedPort } from '@software-factory/inbox-domain-model'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'

/** @riviere-role domain-port-adapter */
export class SnapshotAttentionFeedAdapter implements AttentionFeedPort {
  constructor(private readonly readers: AttentionFeedPort) {}

  listEpicSummaries(): Promise<readonly EpicSummary[]> {
    return this.readers.listEpicSummaries()
  }

  listExecutionRuns(): Promise<readonly ExecutionRunSummary[]> {
    return this.readers.listExecutionRuns()
  }

  listOpenThreads(): Promise<readonly CommentThreadSnapshot[]> {
    return this.readers.listOpenThreads()
  }

  listUnreadAgentEdits(): Promise<readonly AgentEditNoticeSnapshot[]> {
    return this.readers.listUnreadAgentEdits()
  }

  listOpenChangeRequests(ticketNumbers: readonly number[]): Promise<readonly ChangeRequest[]> {
    return this.readers.listOpenChangeRequests(ticketNumbers)
  }
}
