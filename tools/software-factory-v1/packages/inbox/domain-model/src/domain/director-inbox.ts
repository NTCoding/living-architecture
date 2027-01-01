import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { AttentionItem, InboxSnapshot } from '@software-factory/inbox-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'
import { DirectorInboxItem } from './director-inbox-item'

/** @riviere-role value-object */
export class DirectorInbox {
  declare private readonly brand: 'DirectorInbox'

  private constructor(
    private readonly items: readonly DirectorInboxItem[],
    private readonly epicTitles: ReadonlyMap<string, string>,
    private readonly issueTrackerUnavailableReason: string | undefined,
  ) {}

  static fromSignals(input: {
    readonly epics: readonly EpicSummary[]
    readonly runs: readonly ExecutionRunSummary[]
    readonly threads: readonly CommentThreadSnapshot[]
    readonly agentEdits: readonly AgentEditNoticeSnapshot[]
    readonly changeRequests: readonly ChangeRequest[]
    readonly issueTrackerUnavailableReason?: string | undefined
  }): DirectorInbox {
    return new DirectorInbox(
      [
        ...input.runs.map((run) => DirectorInboxItem.fromSuspendedRun(run)),
        ...input.runs.map((run) => DirectorInboxItem.fromFailedRun(run)),
        ...input.runs.map((run) => DirectorInboxItem.fromAnomalousRun(run)),
        ...input.threads.map((thread) => DirectorInboxItem.fromAgentReply(thread)),
        ...input.agentEdits.map((edit) => DirectorInboxItem.fromAgentEdit(edit)),
        ...input.epics.map((epic) => DirectorInboxItem.fromEpicThatWaits(epic)),
        ...input.runs.map((run) => DirectorInboxItem.fromRunReadyForReview(run)),
        ...input.changeRequests
          .filter(({ number }) => !input.runs.some((run) => run.prNumber === number))
          .map((changeRequest) =>
            DirectorInboxItem.fromApprovedChangeRequest(changeRequest, input.epics),
          ),
      ]
        .filter((item) => item !== undefined)
        .toSorted((left, right) => left.compareTo(right)),
      new Map(input.epics.map((epic) => [epic.slug, epic.title])),
      input.issueTrackerUnavailableReason,
    )
  }

  withoutReadItems(): DirectorInbox {
    return new DirectorInbox(
      this.items.filter((item) => item.isUnread()),
      this.epicTitles,
      this.issueTrackerUnavailableReason,
    )
  }

  toSnapshot(): InboxSnapshot {
    return {
      unreadCount: this.items.filter((item) => item.isUnread()).length,
      items: this.items.map((item) => this.withEpicTitle(item.toSnapshot())),
      ...(this.issueTrackerUnavailableReason === undefined
        ? {}
        : { issueTrackerUnavailableReason: this.issueTrackerUnavailableReason }),
    }
  }

  private withEpicTitle(item: AttentionItem): AttentionItem {
    const epicTitle = item.epicSlug === undefined ? undefined : this.epicTitles.get(item.epicSlug)
    return epicTitle === undefined ? item : { ...item, epicTitle }
  }
}
