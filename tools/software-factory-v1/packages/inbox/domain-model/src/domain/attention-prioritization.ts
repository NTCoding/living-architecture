import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  AttentionItem,
  ChangeRequestReadyAttentionItem,
  ExecutionAnomalyAttentionItem,
  ExecutionSuspendedAttentionItem,
  InboxSnapshot,
  PrdAgentReplyAttentionItem,
  StageApprovalReadyAttentionItem,
} from '@software-factory/inbox-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'

function runLabel(run: ExecutionRunSummary): string {
  if (run.title === undefined) {
    return `Run ${run.runId}`
  }
  return run.title
}

function mapSuspendedRunItem(run: ExecutionRunSummary): ExecutionSuspendedAttentionItem {
  const suspendedReason = run.suspendedReason ?? 'Execution suspended awaiting director input'
  return {
    id: `run-suspended:${run.runId}`,
    kind: 'execution-suspended',
    urgencyRank: 1,
    title: `#${String(run.issueNumber)} suspended`,
    subtitle: `${runLabel(run)} · ${suspendedReason}`,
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
  }
}

function mapAnomalyRunItem(run: ExecutionRunSummary): ExecutionAnomalyAttentionItem {
  const anomalySummary = run.anomalySummary ?? 'Step duration exceeded anomaly budget'
  return {
    id: `run-anomaly:${run.runId}`,
    kind: 'execution-anomaly',
    urgencyRank: 2,
    title: `#${String(run.issueNumber)} duration anomaly`,
    subtitle: `${runLabel(run)} · ${anomalySummary}`,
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
  }
}

function mapRunAttentionItems(runs: readonly ExecutionRunSummary[]): readonly AttentionItem[] {
  const suspended = runs
    .filter((run) => run.status === 'suspended')
    .map((run) => mapSuspendedRunItem(run))
  const anomalies = runs.filter((run) => run.hasAnomaly).map((run) => mapAnomalyRunItem(run))
  return [...suspended, ...anomalies]
}

function mapThreadReplyItems(
  threads: readonly CommentThreadSnapshot[],
): readonly PrdAgentReplyAttentionItem[] {
  return threads.flatMap((thread) => {
    const latestMessage = thread.messages.at(-1)
    if (latestMessage?.author !== 'agent' || thread.status !== 'open') {
      return []
    }
    return [
      {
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
      },
    ]
  })
}

function mapAgentEditItems(
  agentEdits: readonly AgentEditNoticeSnapshot[],
): readonly PrdAgentReplyAttentionItem[] {
  return agentEdits
    .filter((edit) => !edit.acknowledged)
    .map((edit) => ({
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
    }))
}

function mapStageApprovalItems(
  epics: readonly EpicSummary[],
): readonly StageApprovalReadyAttentionItem[] {
  return epics.flatMap((epic) => {
    if (epic.archiveState !== 'active') {
      return []
    }
    if (epic.stage !== 'prd-approval' && epic.stage !== 'architecture-approval') {
      return []
    }
    const docType = epic.stage === 'prd-approval' ? 'prd' : 'architecture'
    return [
      {
        id: `stage-approval:${epic.slug}`,
        kind: 'stage-approval-ready',
        urgencyRank: 3,
        title: `${epic.code} awaiting ${docType.toUpperCase()} sign-off`,
        subtitle: epic.title,
        deepLink: {
          screen: 'planning-workspace',
          epicSlug: epic.slug,
          docType,
        },
        epicSlug: epic.slug,
        timestamp: epic.updatedAt,
        unread: true,
        stage: epic.stage,
      },
    ]
  })
}

function findEpicForChangeRequest(
  cr: ChangeRequest,
  epics: readonly EpicSummary[],
): EpicSummary | undefined {
  return epics.find((epic) =>
    epic.githubIssueNumbers.some((issueNumber) => cr.linkedTicketNumbers.includes(issueNumber)),
  )
}

function mapChangeRequestItems(
  changeRequests: readonly ChangeRequest[],
  epics: readonly EpicSummary[],
): readonly ChangeRequestReadyAttentionItem[] {
  return changeRequests.flatMap((cr) => {
    if (cr.state !== 'open' || cr.isDraft || cr.reviewDecision !== 'approved') {
      return []
    }
    const matchingEpic = findEpicForChangeRequest(cr, epics)
    if (matchingEpic === undefined) {
      return []
    }
    return [
      {
        id: `cr-review:${String(cr.number)}`,
        kind: 'change-request-ready-for-review',
        urgencyRank: 4,
        title: `PR #${String(cr.number)} ready for review`,
        subtitle: cr.title,
        deepLink: {
          screen: 'execution',
          epicSlug: matchingEpic.slug,
          issueNumber: cr.linkedTicketNumbers[0],
        },
        epicSlug: matchingEpic.slug,
        timestamp: cr.updatedAt,
        unread: false,
        prNumber: cr.number,
        prUrl: cr.url,
      },
    ]
  })
}

function compareAttentionItems(left: AttentionItem, right: AttentionItem): number {
  if (left.urgencyRank !== right.urgencyRank) {
    return left.urgencyRank - right.urgencyRank
  }
  const timestampOrder = right.timestamp.localeCompare(left.timestamp)
  if (timestampOrder !== 0) {
    return timestampOrder
  }
  return left.id.localeCompare(right.id)
}

/**
 * @riviere-role domain-service
 * @riviere-role-justification Stateless prioritization policy across planning, execution telemetry, and change-request signals producing the ordered director inbox snapshot.
 */
export function prioritizeAttentionItems(input: {
  readonly epics: readonly EpicSummary[]
  readonly runs: readonly ExecutionRunSummary[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly changeRequests: readonly ChangeRequest[]
}): InboxSnapshot {
  const items = [
    ...mapRunAttentionItems(input.runs),
    ...mapThreadReplyItems(input.threads),
    ...mapAgentEditItems(input.agentEdits),
    ...mapStageApprovalItems(input.epics),
    ...mapChangeRequestItems(input.changeRequests, input.epics),
  ].toSorted(compareAttentionItems)
  return {
    unreadCount: items.filter((item) => item.unread).length,
    items,
  }
}
