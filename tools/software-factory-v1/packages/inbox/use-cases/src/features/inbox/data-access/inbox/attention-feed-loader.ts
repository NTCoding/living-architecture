import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
} from '@software-factory/issue-tracking-published-language'
import type {
  AttentionFeedSnapshot,
  AttentionFeedSources,
} from '../../queries/attention-feed-snapshot'

interface ChangeRequestsAnswer {
  readonly changeRequests: readonly ChangeRequest[]
  readonly issueTrackerUnavailableReason?: string | undefined
}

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
    const finishedRuns = runs.filter((run) => run.status === 'completed')
    const issueNumbers = Array.from(new Set(finishedRuns.map((run) => run.issueNumber)))
    return {
      epics,
      runs,
      threads,
      agentEdits,
      ...(await this.loadChangeRequests(issueNumbers)),
    }
  }

  private async loadChangeRequests(issueNumbers: readonly number[]): Promise<ChangeRequestsAnswer> {
    if (issueNumbers.length === 0) {
      return { changeRequests: [] }
    }
    try {
      return { changeRequests: await this.sources.listOpenChangeRequests(issueNumbers) }
    } catch (error) {
      if (error instanceof IssueTrackerUnavailableError) {
        return { changeRequests: [], issueTrackerUnavailableReason: error.message }
      }
      throw error
    }
  }
}
