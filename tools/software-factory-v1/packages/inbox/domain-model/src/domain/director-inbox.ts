import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { InboxSnapshot } from '@software-factory/inbox-published-language'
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
        ...input.epics.map((epic) => DirectorInboxItem.fromEpicAwaitingSignOff(epic)),
        ...input.changeRequests.map((changeRequest) =>
          DirectorInboxItem.fromApprovedChangeRequest(changeRequest, input.epics),
        ),
      ]
        .filter((item) => item !== undefined)
        .toSorted((left, right) => left.compareTo(right)),
      input.issueTrackerUnavailableReason,
    )
  }

  withoutReadItems(): DirectorInbox {
    return new DirectorInbox(
      this.items.filter((item) => item.isUnread()),
      this.issueTrackerUnavailableReason,
    )
  }

  toSnapshot(): InboxSnapshot {
    return {
      unreadCount: this.items.filter((item) => item.isUnread()).length,
      items: this.items.map((item) => item.toSnapshot()),
      ...(this.issueTrackerUnavailableReason === undefined
        ? {}
        : { issueTrackerUnavailableReason: this.issueTrackerUnavailableReason }),
    }
  }
}
