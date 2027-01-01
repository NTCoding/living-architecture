import {
  ExecutionRunReading,
  type ExecutionRunSummary,
  type RunWait,
} from '@software-factory/execution-telemetry-published-language'
import type { AttentionItem } from '@software-factory/inbox-published-language'
import {
  ChangeRequestReading,
  type ChangeRequest,
} from '@software-factory/issue-tracking-published-language'
import {
  PLANNING_DOCUMENT_NAMES,
  PlanningStagePhaseReading,
  type AgentEditNoticeSnapshot,
  type CommentThreadSnapshot,
  type EpicSummary,
} from '@software-factory/planning-published-language'

const UNKNOWN_SLOW_STEP = 'One step took longer than it should.'

function firstLineOf(text: string): string {
  const trimmed = text.trim()
  const lineEnd = trimmed.indexOf('\n')
  return lineEnd === -1 ? trimmed : trimmed.slice(0, lineEnd)
}

function requestOf(wait: RunWait | undefined): string {
  switch (wait?.kind) {
    case undefined:
      return 'An older version of the factory started this ticket. Start it again.'
    case 'question':
      return `The agents ask: ${firstLineOf(wait.text)}`
    case 'stopped':
      return `The factory stopped: ${firstLineOf(wait.text)}`
    case 'plan':
      return 'Approve the plan, so that the factory can implement the ticket.'
    case 'responses':
      return 'Approve the responses to the review of the pull request.'
  }
}

function slowStepOf(run: ExecutionRunSummary): string {
  const slowStep = run.steps.find((step) => step.isAnomaly)
  return slowStep === undefined
    ? UNKNOWN_SLOW_STEP
    : `The step “${slowStep.label}” took ${String(Math.round(slowStep.durationSeconds / 60))} minutes.`
}

function ticketOf(run: ExecutionRunSummary): string {
  const number = `#${String(run.issueNumber)}`
  return run.title === undefined ? `Ticket ${number}` : `${number} ${run.title}`
}

function readyPullRequest(number: number): string {
  return `Pull request #${String(number)} is ready for your review.`
}

/** The stage that creates the tickets is the only one without a document. */
function resultOfStage(epic: EpicSummary): string {
  return epic.stage === 'task-creation'
    ? 'tickets are'
    : `${PLANNING_DOCUMENT_NAMES[epic.activeDocType]} is`
}

/** @riviere-role value-object */
export class DirectorInboxItem {
  declare private readonly brand: 'DirectorInboxItem'

  private constructor(private readonly snapshot: AttentionItem) {}

  static fromSuspendedRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (run.status !== 'suspended' || run.issueClosed === true) {
      return undefined
    }
    return DirectorInboxItem.fromRun(run, 'execution-suspended', requestOf(run.waitsFor))
  }

  static fromFailedRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (run.status !== 'failed' || run.issueClosed === true) {
      return undefined
    }
    return DirectorInboxItem.fromRun(
      run,
      'execution-failed',
      run.failureReason ?? 'The factory recorded no reason.',
    )
  }

  static fromAnomalousRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (
      !run.hasAnomaly ||
      run.status !== 'running' ||
      ExecutionRunReading.fromSummary(run).waitsForPerson()
    ) {
      return undefined
    }
    const anomalySummary = run.anomalySummary ?? slowStepOf(run)
    return new DirectorInboxItem({
      id: `run-anomaly:${run.runId}`,
      kind: 'execution-anomaly',
      urgencyRank: 4,
      title: ticketOf(run),
      subtitle: anomalySummary,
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
      urgencyRank: 3,
      title: `The agent replied to your comment on the ${PLANNING_DOCUMENT_NAMES[thread.docType]}`,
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
      urgencyRank: 3,
      title: `The agent changed the ${PLANNING_DOCUMENT_NAMES[edit.docType]}`,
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

  static fromEpicThatWaits(epic: EpicSummary): DirectorInboxItem | undefined {
    const request = PlanningStagePhaseReading.fromPhase(epic.phase).requestToPerson()
    if (epic.archiveState !== 'active' || request === undefined) {
      return undefined
    }
    const waitingEpic = {
      urgencyRank: 2,
      deepLink: { screen: 'planning-workspace', epicSlug: epic.slug },
      epicSlug: epic.slug,
      timestamp: epic.updatedAt,
      unread: true,
      stage: epic.stage,
    } as const
    return new DirectorInboxItem(
      request === 'questions'
        ? {
            ...waitingEpic,
            id: `stage-questions:${epic.slug}`,
            kind: 'stage-questions-ready',
            title: `The agent has questions about the ${PLANNING_DOCUMENT_NAMES[epic.activeDocType]}`,
            subtitle: 'Answer them, and the agent writes the draft.',
          }
        : {
            ...waitingEpic,
            id: `stage-approval:${epic.slug}`,
            kind: 'stage-approval-ready',
            title: `The ${resultOfStage(epic)} ready for your review`,
            subtitle: 'Approve it, or comment on what has to change.',
          },
    )
  }

  static fromRunReadyForReview(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    const { prNumber, prUrl } = run
    if (
      prNumber === undefined ||
      prUrl === undefined ||
      !ExecutionRunReading.fromSummary(run).isReadyForReview()
    ) {
      return undefined
    }
    return new DirectorInboxItem({
      id: `cr-review:${String(prNumber)}`,
      kind: 'change-request-ready-for-review',
      urgencyRank: 2,
      title: ticketOf(run),
      subtitle: readyPullRequest(prNumber),
      deepLink: {
        screen: 'execution',
        epicSlug: run.epicSlug,
        issueNumber: run.issueNumber,
      },
      epicSlug: run.epicSlug,
      timestamp: run.updatedAt,
      unread: false,
      prNumber,
      prUrl,
    })
  }

  static fromApprovedChangeRequest(
    changeRequest: ChangeRequest,
    epics: readonly EpicSummary[],
  ): DirectorInboxItem | undefined {
    if (!ChangeRequestReading.fromChangeRequest(changeRequest).isReadyForReview()) {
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
      urgencyRank: 2,
      title: changeRequest.title,
      subtitle: readyPullRequest(changeRequest.number),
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

  private static fromRun(
    run: ExecutionRunSummary,
    kind: 'execution-suspended' | 'execution-failed',
    subtitle: string,
  ): DirectorInboxItem {
    return new DirectorInboxItem({
      id: `${kind}:${run.runId}`,
      kind,
      urgencyRank: 1,
      title: ticketOf(run),
      subtitle,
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
