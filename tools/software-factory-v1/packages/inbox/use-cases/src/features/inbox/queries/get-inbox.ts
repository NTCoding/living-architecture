import {
  prioritizeAttentionItems,
  type AttentionFeedPort,
} from '@software-factory/inbox-domain-model'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'

/** @riviere-role query-model-use-case-input */
export interface GetInboxInput {
  readonly includeRead?: boolean
}

/** @riviere-role query-model */
export interface InboxQueryModel {
  readonly inbox: InboxSnapshot
}

/** @riviere-role query-model-use-case */
export class GetInbox {
  constructor(private readonly feed: AttentionFeedPort) {}

  async execute(input: GetInboxInput): Promise<InboxQueryModel> {
    const [epics, runs, threads, agentEdits] = await Promise.all([
      this.feed.listEpicSummaries(),
      this.feed.listExecutionRuns(),
      this.feed.listOpenThreads(),
      this.feed.listUnreadAgentEdits(),
    ])
    const issueNumbers = Array.from(new Set(epics.flatMap((epic) => epic.githubIssueNumbers)))
    const changeRequests = await this.feed.listOpenChangeRequests(issueNumbers)
    const snapshot = prioritizeAttentionItems({
      epics,
      runs,
      threads,
      agentEdits,
      changeRequests,
    })
    if (input.includeRead === false) {
      return {
        inbox: {
          unreadCount: snapshot.unreadCount,
          items: snapshot.items.filter((item) => item.unread),
        },
      }
    }
    return { inbox: snapshot }
  }
}
