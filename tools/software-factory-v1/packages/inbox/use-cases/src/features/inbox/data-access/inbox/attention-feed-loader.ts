import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AttentionFeedSnapshot,
  AttentionFeedSources,
} from '../../queries/attention-feed-snapshot'

/** @riviere-role query-model-loader */
export class AttentionFeedLoader {
  constructor(private readonly sources: AttentionFeedSources) {}

  async load(): Promise<AttentionFeedSnapshot> {
    const [epics, runs, threads, agentEdits] = await Promise.all([
      this.sources.listEpicSummaries(),
      this.sources.listExecutionRuns(),
      this.sources.listOpenThreads(),
      this.sources.listUnreadAgentEdits(),
    ])
    const issueNumbers = Array.from(new Set(epics.flatMap((epic) => epic.githubIssueNumbers)))
    const changeRequests = await this.loadChangeRequests(issueNumbers)
    return {
      epics,
      runs,
      threads,
      agentEdits,
      changeRequests,
    }
  }

  private async loadChangeRequests(
    issueNumbers: readonly number[],
  ): Promise<readonly ChangeRequest[]> {
    if (issueNumbers.length === 0) {
      return []
    }
    return this.sources.listOpenChangeRequests(issueNumbers)
  }
}
