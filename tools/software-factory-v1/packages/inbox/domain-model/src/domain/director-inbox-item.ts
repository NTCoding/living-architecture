import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { AttentionItem } from '@software-factory/inbox-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'

/** @riviere-role value-object */
export class DirectorInboxItem {
  declare private readonly brand: 'DirectorInboxItem'

  private constructor(private readonly snapshot: AttentionItem) {}

  static fromSuspendedRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (run.status !== 'suspended') {
      return undefined
    }
    const runTitle = run.title ?? `Run ${run.runId}`
    const suspendedReason = run.suspendedReason ?? 'Execution suspended awaiting director input'
    return new DirectorInboxItem({
      id: `run-suspended:${run.runId}`,
      kind: 'execution-suspended',
      urgencyRank: 1,
      title: `#${String(run.issueNumber)} suspended`,
      subtitle: `${runTitle} · ${suspendedReason}`,
      deepLink: {
        screen: 'execution',
        epicSlug: run.epicSlug,
        issueNumber: run.issueNumber,
      },
      epicSlug: run.epicSlug,
      timestamp: run.updatedAt,
      unread: true,
      runId: run.runId,
      issueNumber: run.issueNumber,
      suspendedReason,
    })
  }

  static fromAnomalousRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (!run.hasAnomaly) {
      return undefined
    }
    const runTitle = run.title ?? `Run ${run.runId}`
    const anomalySummary = run.anomalySummary ?? 'Step duration exceeded anomaly budget'
    return new DirectorInboxItem({
      id: `run-anomaly:${run.runId}`,
      kind: 'execution-anomaly',
      urgencyRank: 2,
      title: `#${String(run.issueNumber)} duration anomaly`,
      subtitle: `${runTitle} · ${anomalySummary}`,
      deepLink: {
        screen: 'execution',
        epicSlug: run.epicSlug,
        issueNumber: run.issueNumber,
      },
      epicSlug: run.epicSlug,
      timestamp: run.updatedAt,
      unread: true,
      runId: run.runId,
      issueNumber: run.issueNumber,
      anomalySummary,
    })
  }

  static fromAgentReply(thread: CommentThreadSnapshot): DirectorInboxItem | undefined {
    const latestMessage = thread.messages.at(-1)
    if (latestMessage?.author !== 'agent' || thread.status !== 'open') {
      return undefined
    }
    return new DirectorInboxItem({
      id: `prd-reply:${thread.id}`,
      kind: 'prd-agent-reply',
      urgencyRank: 2,
      title: `Agent replied on ${thread.id} (${thread.docType})`,
      subtitle: latestMessage.body,
      deepLink: {
        screen: 'planning-workspace',
        epicSlug: thread.epicSlug,
        docType: thread.docType,
        threadId: thread.id,
      },
      epicSlug: thread.epicSlug,
      timestamp: thread.updatedAt,
      unread: true,
      docType: thread.docType,
      threadId: thread.id,
    })
  }

  static fromAgentEdit(edit: AgentEditNoticeSnapshot): DirectorInboxItem | undefined {
    if (edit.acknowledged) {
      return undefined
    }
    return new DirectorInboxItem({
      id: `agent-edit:${edit.id}`,
      kind: 'prd-agent-reply',
      urgencyRank: 2,
      title: `Unread agent edit on ${edit.docType}`,
      subtitle: edit.summary,
      deepLink: {
        screen: 'planning-workspace',
        epicSlug: edit.epicSlug,
        docType: edit.docType,
      },
      epicSlug: edit.epicSlug,
      timestamp: edit.createdAt,
      unread: true,
      docType: edit.docType,
      editNoticeId: edit.id,
    })
  }

  static fromEpicAwaitingSignOff(epic: EpicSummary): DirectorInboxItem | undefined {
    if (epic.archiveState !== 'active' || epic.phase?.status !== 'drafting') {
      return undefined
    }
    return new DirectorInboxItem({
      id: `stage-approval:${epic.slug}`,
      kind: 'stage-approval-ready',
      urgencyRank: 3,
      title: `${epic.code} awaiting ${epic.activeDocType.toUpperCase()} sign-off`,
      subtitle: epic.title,
      deepLink: {
        screen: 'planning-workspace',
        epicSlug: epic.slug,
        docType: epic.activeDocType,
      },
      epicSlug: epic.slug,
      timestamp: epic.updatedAt,
      unread: true,
      stage: epic.stage,
    })
  }

  static fromApprovedChangeRequest(
    changeRequest: ChangeRequest,
    epics: readonly EpicSummary[],
  ): DirectorInboxItem | undefined {
    if (
      changeRequest.state !== 'open' ||
      changeRequest.isDraft ||
      changeRequest.reviewDecision !== 'approved'
    ) {
      return undefined
    }
    const linkedEpic = epics.find((epic) =>
      epic.githubIssueNumbers.some((issueNumber) =>
        changeRequest.linkedTicketNumbers.includes(issueNumber),
      ),
    )
    if (linkedEpic === undefined) {
      return undefined
    }
    return new DirectorInboxItem({
      id: `cr-review:${String(changeRequest.number)}`,
      kind: 'change-request-ready-for-review',
      urgencyRank: 4,
      title: `PR #${String(changeRequest.number)} ready for review`,
      subtitle: changeRequest.title,
      deepLink: {
        screen: 'execution',
        epicSlug: linkedEpic.slug,
        issueNumber: changeRequest.linkedTicketNumbers[0],
      },
      epicSlug: linkedEpic.slug,
      timestamp: changeRequest.updatedAt,
      unread: false,
      prNumber: changeRequest.number,
      prUrl: changeRequest.url,
    })
  }

  compareTo(other: DirectorInboxItem): number {
    return (
      this.snapshot.urgencyRank - other.snapshot.urgencyRank ||
      other.snapshot.timestamp.localeCompare(this.snapshot.timestamp) ||
      this.snapshot.id.localeCompare(other.snapshot.id)
    )
  }

  isUnread(): boolean {
    return this.snapshot.unread
  }

  toSnapshot(): AttentionItem {
    return this.snapshot
  }
}
