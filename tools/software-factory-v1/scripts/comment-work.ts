import { AgentRequest, PlanningProgress } from '@software-factory/planning-domain-model'
import type {
  AgentRequestSnapshot,
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type { EpicWorkspaceQueryModel } from '@software-factory/planning-use-cases'
import { rulesLines } from './planning-prompt-lines'

/** @riviere-role main */
export interface CommentWorkUnderWork {
  readonly epicSlug: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
}

/**
 * Everything the agent needs for one round of comments, read once: the epic, its documents, its
 * threads and the requests of the person. The prompt and the check of the answer both use it.
 * @riviere-role main
 */
export interface CommentWorkPending {
  readonly working: CommentWorkUnderWork
  readonly documents: readonly PlanningDocumentSnapshot[]
  /** The documents the person changed and wants the agent to read again. */
  readonly changedDocuments: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly requests: readonly AgentRequestSnapshot[]
  /** When the newest change was made. Whatever the person does later isn't in this round. */
  readonly readUntil: string
}

/**
 * The round of comments that one epic waits for, or nothing when the agent has nothing to do: no
 * comment is open and the person hasn't sent a changed document.
 * @riviere-role main
 */
export function pendingCommentWorkOf(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
}): CommentWorkPending | undefined {
  const { workspace } = input
  const requests = workspace.agentRequests.filter(
    (request) => !AgentRequest.fromSnapshot(request).asksForStageWork(),
  )
  const changedDocuments = requests
    .filter(({ job }) => job === 'agent-notified')
    .flatMap(({ stage }) => documentsOfStage(stage, workspace))
  const hasOpenThreads = openThreadsOf(workspace.threads).length > 0
  if (requests.length === 0 || (!hasOpenThreads && changedDocuments.length === 0)) {
    return undefined
  }
  return {
    working: {
      epicSlug: input.epicSlug,
      title: workspace.epic.title,
      summary: workspace.epic.summary,
      stage: workspace.epic.stage,
    },
    documents: workspace.documents,
    changedDocuments,
    threads: workspace.threads,
    requests,
    readUntil: newestChangeIn(workspace),
  }
}

function documentsOfStage(
  stage: PlanningStage,
  { documents, questions }: EpicWorkspaceQueryModel,
): readonly PlanningDocumentSnapshot[] {
  const docType = PlanningProgress.fromSnapshots({ stage, documents, questions }).documentType()
  return documents.filter((document) => document.docType === docType)
}

/**
 * Whether the first time is after the second one. Some documents have a time without milliseconds, so
 * the times are compared as moments and not as text.
 * @riviere-role main
 */
export function isLater(time: string, otherTime: string): boolean {
  return Date.parse(time) > Date.parse(otherTime)
}

function newestChangeIn({ epic, documents, threads }: EpicWorkspaceQueryModel): string {
  return [
    ...documents.map(({ updatedAt }) => updatedAt),
    ...threads.flatMap(({ messages }) => messages.map(({ createdAt }) => createdAt)),
  ].reduce((newest, changedAt) => (isLater(changedAt, newest) ? changedAt : newest), epic.updatedAt)
}

/**
 * The rules a comment is answered by: the ones for everything the agent writes, and the ones for a
 * reply.
 * @riviere-role main
 */
export interface CommentRules {
  readonly sharedRules: string
  readonly commentRules: string
}

/**
 * The prompt for one round of comments. It has the open threads with their passages, the documents
 * as they are now, the rules for a reply and the shape of the answer.
 * @riviere-role main
 */
export function commentWorkPromptOf(pending: CommentWorkPending, rules: CommentRules): string {
  const openThreads = openThreadsOf(pending.threads)
  return [
    `You are the planning agent for one epic, and the epic has reached ${pending.working.stage}.`,
    '',
    'The epic, as the person wrote it:',
    `Title: ${pending.working.title}`,
    `Summary: ${pending.working.summary}`,
    '',
    ...pending.changedDocuments.flatMap(changedDocumentLines),
    ...openThreadLines(openThreads),
    'These are the documents, as they are now.',
    '',
    ...documentsToRead(pending, openThreads).flatMap(documentLines),
    ...rulesLines('The rules for every stage:', rules.sharedRules),
    ...rulesLines('The rules for a reply:', rules.commentRules),
    ...answerLines(pending, openThreads),
  ].join('\n')
}

function changedDocumentLines({ docType }: PlanningDocumentSnapshot): readonly string[] {
  return [
    `The person has changed the ${docType} document and wants you to read it again. Look for sentences that contradict the change, and for words that don't fit any more.`,
    '',
  ]
}

function openThreadLines(openThreads: readonly CommentThreadSnapshot[]): readonly string[] {
  return openThreads.length === 0
    ? []
    : [
        'The person has written to you about it. These are the comments on it that are still open, in the order they were written. Each quotes the passage it was written on, then every message in the thread, oldest first, with who wrote it.',
        '',
        ...openThreads.flatMap(threadLines),
      ]
}

function documentsToRead(
  pending: CommentWorkPending,
  openThreads: readonly CommentThreadSnapshot[],
): readonly PlanningDocumentSnapshot[] {
  const docTypes = [...pending.changedDocuments, ...openThreads].map(({ docType }) => docType)
  return pending.documents.filter(({ docType }) => docTypes.includes(docType))
}

const REPLY_SHAPE =
  '{"threadId":"<the id of a thread above>","body":"<what you answer>","edits":[{"replace":"<the exact words of the document>","with":"<the new words>"}]}'
const COMMENT_SHAPE =
  '{"passage":"<the exact words of the changed document>","body":"<what has to be corrected or decided>"}'

function answerLines(
  pending: CommentWorkPending,
  openThreads: readonly CommentThreadSnapshot[],
): readonly string[] {
  const hasThreads = openThreads.length > 0
  const hasChanges = pending.changedDocuments.length > 0
  const reviewed = JSON.stringify(pending.changedDocuments.map(({ docType }) => docType))
  const replies = `"replies":[${hasThreads ? REPLY_SHAPE : ''}]`
  const comments = hasChanges ? `,"comments":[${COMMENT_SHAPE}]` : ''
  return [
    `Answer with JSON only, in the shape {"readUntil":"${pending.readUntil}","reviewed":${reviewed},${replies}${comments}}.`,
    'Copy "readUntil" and "reviewed" exactly. They tell the factory what you have read.',
    ...(hasThreads ? REPLY_RULES : []),
    ...(hasChanges ? COMMENT_RULES : []),
  ]
}

const REPLY_RULES = [
  'Reply to each thread above that waits on you, and to no thread that is not named above.',
  'Change a document with "edits", and leave "edits" out of a reply that changes nothing.',
  'Each edit changes the document its thread is on. Copy the words after "replace" exactly, with their line breaks. They have to be in the document once. An approved document can’t be changed.',
]

const COMMENT_RULES = [
  'Write a comment only when something in the changed document has to be corrected or decided. Leave "comments" out when the document is fine.',
  'Copy the words after "passage" from one paragraph, without Markdown marks. They have to be in the document once.',
]

/** @riviere-role main */
export function openThreadsOf(
  threads: readonly CommentThreadSnapshot[],
): readonly CommentThreadSnapshot[] {
  return threads.filter((thread) => thread.status === 'open')
}

/**
 * Whether the person wrote last in the thread.
 * @riviere-role main
 */
export function waitsOnAgent(thread: CommentThreadSnapshot): boolean {
  return thread.messages.at(-1)?.author === 'human'
}

function threadLines(thread: CommentThreadSnapshot): readonly string[] {
  return [
    `### ${thread.id}, on the ${thread.docType} document, quoted under "${thread.anchor.headingPath}"`,
    ...quotedLines(thread.anchor.quote),
    ...changedDocumentLine(thread),
    ...thread.messages.flatMap(messageLines),
    ...waitingLine(thread),
    '',
  ]
}

function documentLines(document: PlanningDocumentSnapshot): readonly string[] {
  return [
    `<document type="${document.docType}" status="${document.status}">`,
    document.markdown.trim(),
    '</document>',
    '',
  ]
}

function quotedLines(quote: string): readonly string[] {
  return quote.split('\n').map((line) => `> ${line}`)
}

function changedDocumentLine(thread: CommentThreadSnapshot): readonly string[] {
  if (thread.anchorState !== 'detached') {
    return []
  }
  return [
    'The document has changed since this passage was quoted, so those words are no longer in it.',
  ]
}

function messageLines(message: CommentMessageSnapshot): readonly string[] {
  return [`- ${message.author} (${message.createdAt}): ${message.body}`]
}

function waitingLine(thread: CommentThreadSnapshot): readonly string[] {
  if (!waitsOnAgent(thread)) {
    return []
  }
  return ['The person wrote last in this thread, so it waits on your reply.']
}
