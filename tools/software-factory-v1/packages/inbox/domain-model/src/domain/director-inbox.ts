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
        ...newestRunOfEachPullRequest(input.runs).map((run) =>
          DirectorInboxItem.fromRunToReview(run, input.changeRequests),
        ),
        ...input.epics.map((epic) => DirectorInboxItem.fromAgentWork(epic, input)),
        ...input.epics.map((epic) => DirectorInboxItem.fromEpicAwaitingApproval(epic)),
      ]
        .filter((item) => item !== undefined)
        .toSorted((left, right) => left.compareTo(right)),
      input.issueTrackerUnavailableReason,
    )
  }

  toSnapshot(): InboxSnapshot {
    return {
      unreadCount: this.items.length,
      items: this.items.map((item) => item.toSnapshot()),
      ...(this.issueTrackerUnavailableReason === undefined
        ? {}
        : { issueTrackerUnavailableReason: this.issueTrackerUnavailableReason }),
    }
  }
}

/** More than one run can work on a pull request. Only the newest one knows whether it is ready. */
function newestRunOfEachPullRequest(
  runs: readonly ExecutionRunSummary[],
): readonly ExecutionRunSummary[] {
  const newestFirst = runs.toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  return newestFirst.filter(
    (run, position) =>
      newestFirst.findIndex((other) => other.prNumber === run.prNumber) === position,
  )
}
