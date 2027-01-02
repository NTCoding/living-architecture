import type {
  AgentConversation,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import type { AttentionItem } from '@software-factory/inbox-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'

const DOCUMENT_LABELS: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problem definition',
  'solution-exploration': 'solution exploration',
  prd: 'PRD',
  architecture: 'architecture',
  dogfooding: 'dogfooding plan',
  delivery: 'delivery plan',
}

/** Who raises the problem when a run stops and no agent did, such as a limit that it reached. */
const FACTORY = 'factory'

/** @riviere-role value-object */
export class DirectorInboxItem {
  declare private readonly brand: 'DirectorInboxItem'

  private constructor(private readonly snapshot: AttentionItem) {}

  static fromSuspendedRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (run.status !== 'suspended' || run.issueClosed === true) {
      return undefined
    }
    return DirectorInboxItem.fromRun(run, 'execution-suspended', sentenceOfSuspendedRun(run))
  }

  static fromFailedRun(run: ExecutionRunSummary): DirectorInboxItem | undefined {
    if (run.status !== 'failed' || run.issueClosed === true) {
      return undefined
    }
    return DirectorInboxItem.fromRun(
      run,
      'execution-failed',
      'The agents failed to finish the ticket',
    )
  }

  /** The factory ends a run in the review column once its pull request is ready for a person. */
  static fromRunToReview(
    run: ExecutionRunSummary,
    changeRequests: readonly ChangeRequest[],
  ): DirectorInboxItem | undefined {
    const { prNumber, prUrl } = run
    if (run.status !== 'completed' || run.boardColumn !== 'human-review') {
      return undefined
    }
    if (run.issueClosed === true || prNumber === undefined || prUrl === undefined) {
      return undefined
    }
    if (changeRequests.some(({ number, state }) => number === prNumber && state !== 'open')) {
      return undefined
    }
    return new DirectorInboxItem({
      id: `cr-review:${String(prNumber)}`,
      kind: 'change-request-ready-for-review',
      urgencyRank: 4,
      title: `Pull request #${String(prNumber)} is ready for your review`,
      subtitle: titleOf(run),
      deepLink: { screen: 'execution', epicSlug: run.epicSlug, issueNumber: run.issueNumber },
      epicSlug: run.epicSlug,
      timestamp: run.updatedAt,
      prNumber,
      prUrl,
    })
  }

  /** One item for everything that the agent wrote in an epic since the person last looked. */
  static fromAgentWork(
    epic: EpicSummary,
    work: {
      readonly threads: readonly CommentThreadSnapshot[]
      readonly agentEdits: readonly AgentEditNoticeSnapshot[]
    },
  ): DirectorInboxItem | undefined {
    const threads = work.threads
      .filter((thread) => thread.epicSlug === epic.slug && waitsForPerson(thread))
      .toSorted((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    const edits = work.agentEdits
      .filter((edit) => edit.epicSlug === epic.slug && !edit.acknowledged)
      .filter((edit) => !threads.some((thread) => thread.id === edit.threadId))
      .toSorted((first, second) => second.createdAt.localeCompare(first.createdAt))
    const [newest] = [
      ...threads.map(({ docType, id, updatedAt }) => ({ docType, threadId: id, at: updatedAt })),
      ...edits.map(({ docType, createdAt }) => ({ docType, threadId: undefined, at: createdAt })),
    ]
    if (newest === undefined) {
      return undefined
    }
    return new DirectorInboxItem({
      id: `agent-work:${epic.slug}`,
      kind: 'prd-agent-reply',
      urgencyRank: 2,
      title: sentenceOfAgentWork(threads, edits),
      subtitle: epic.title,
      deepLink: {
        screen: 'planning-workspace',
        epicSlug: epic.slug,
        docType: newest.docType,
        ...(newest.threadId === undefined ? {} : { threadId: newest.threadId }),
      },
      epicSlug: epic.slug,
      timestamp: newest.at,
    })
  }

  static fromEpicAwaitingApproval(epic: EpicSummary): DirectorInboxItem | undefined {
    if (epic.archiveState !== 'active' || epic.phase?.status !== 'drafting') {
      return undefined
    }
    return new DirectorInboxItem({
      id: `stage-approval:${epic.slug}`,
      kind: 'stage-approval-ready',
      urgencyRank: 3,
      title:
        epic.stage === 'task-creation'
          ? 'The tickets are ready for your approval'
          : `The ${DOCUMENT_LABELS[epic.activeDocType]} is ready for your approval`,
      subtitle: epic.title,
      deepLink: {
        screen: 'planning-workspace',
        epicSlug: epic.slug,
        docType: epic.activeDocType,
      },
      epicSlug: epic.slug,
      timestamp: epic.updatedAt,
      stage: epic.stage,
    })
  }

  private static fromRun(
    run: ExecutionRunSummary,
    kind: 'execution-suspended' | 'execution-failed',
    title: string,
  ): DirectorInboxItem {
    return new DirectorInboxItem({
      id: `${kind}:${run.runId}`,
      kind,
      urgencyRank: 1,
      title,
      subtitle: titleOf(run),
      deepLink: { screen: 'execution', epicSlug: run.epicSlug, issueNumber: run.issueNumber },
      epicSlug: run.epicSlug,
      timestamp: run.updatedAt,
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

  toSnapshot(): AttentionItem {
    return this.snapshot
  }
}

function titleOf(run: ExecutionRunSummary): string {
  return run.title ?? `Ticket #${String(run.issueNumber)}`
}

function sentenceOfSuspendedRun(run: ExecutionRunSummary): string {
  switch (run.waitsFor?.kind) {
    case 'plan':
      return 'The plan is ready for your approval'
    case 'responses':
      return 'The fixes are ready for your approval'
    case 'question':
    case 'stopped':
    case undefined:
      return sentenceOfUnresolved(
        run.conversations.filter((conversation) => !conversation.resolved),
      )
  }
}

function sentenceOfUnresolved(unresolved: readonly AgentConversation[]): string {
  const raisedByFactory = unresolved.find((conversation) => conversation.raisedBy === FACTORY)
  if (raisedByFactory !== undefined) {
    return raisedByFactory.title
  }
  const [agent, ...otherAgents] = new Set(unresolved.map((conversation) => conversation.raisedBy))
  if (agent === undefined) {
    return 'The ticket requires your attention'
  }
  const needs = otherAgents.length === 0 ? `The ${agent} agent needs` : 'The agents need'
  return unresolved.length === 1
    ? `${needs} an answer`
    : `${needs} ${String(unresolved.length)} answers`
}

function waitsForPerson(thread: CommentThreadSnapshot): boolean {
  return thread.status === 'open' && thread.messages.at(-1)?.author === 'agent'
}

/** An agent can open a thread too. Then it comments on the document and replies to nobody. */
function sentenceOfAgentWork(
  threads: readonly CommentThreadSnapshot[],
  edits: readonly AgentEditNoticeSnapshot[],
): string {
  const replies = threads.filter((thread) => thread.messages[0]?.author === 'human')
  const comments = threads.filter((thread) => thread.messages[0]?.author === 'agent')
  return `The agent ${listed([
    ...workOnComments(replies.length),
    ...workOnDocuments('commented on', comments),
    ...workOnDocuments(
      'changed',
      edits.filter((edit) => edit.kind === 'applied'),
    ),
    ...workOnDocuments(
      'proposed changes to',
      edits.filter((edit) => edit.kind === 'proposed'),
    ),
  ])}`
}

function workOnComments(replyCount: number): readonly string[] {
  switch (replyCount) {
    case 0:
      return []
    case 1:
      return ['replied to one of your comments']
    default:
      return [`replied to ${String(replyCount)} of your comments`]
  }
}

function workOnDocuments(
  verb: string,
  work: readonly { readonly docType: PlanningDocumentType }[],
): readonly string[] {
  const documents = new Set(work.map(({ docType }) => `the ${DOCUMENT_LABELS[docType]}`))
  return documents.size === 0 ? [] : [`${verb} ${listed([...documents])}`]
}

function listed(parts: readonly string[]): string {
  return new Intl.ListFormat('en-GB').format(parts)
}
