import { PassageNotReplaceableError } from '@software-factory/planning-domain-model'
import type {
  AgentRequestJob,
  AgentRequestSnapshot,
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type {
  AnswerCommentRound,
  EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import { rulesLines } from './planning-prompt-lines'

/**
 * The loop that serves each request job. A stage's own move is served by the stage loop, from the
 * stage that waits, because the request was raised by the move the stage is in rather than by
 * anything the person wrote. A request the person raised to get the agent's attention — a comment
 * they wrote, or the sync control they pressed after editing a document — is served here, from the
 * comments those requests are about. Every job is named, so a job the factory adds does not compile
 * until somebody says which loop serves it.
 */
const LOOP_SERVING_JOB: Readonly<Record<AgentRequestJob, 'the stage loop' | 'the comment loop'>> = {
  'stage-moved': 'the stage loop',
  'answers-sent': 'the stage loop',
  'comment-raised': 'the comment loop',
  'agent-notified': 'the comment loop',
}

/**
 * Whether a request is the person asking for their comments to be answered, and so work for the
 * comment loop. It says nothing about whether the epic has a comment that waits.
 * @riviere-role main
 */
export function servedByCommentLoop(job: AgentRequestJob): boolean {
  return LOOP_SERVING_JOB[job] === 'the comment loop'
}

/** @riviere-role main */
export interface CommentWorkUnderWork {
  readonly epicSlug: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
}

/**
 * The whole of one comment round, read once: the epic it is asked on, its documents, every thread the
 * epic holds, and the requests the person raised that this round serves. The prompt is written from this, and so
 * is the answer, so a reply the agent writes by hand lands exactly where the prompt said it would.
 * @riviere-role main
 */
export interface CommentWorkPending {
  readonly working: CommentWorkUnderWork
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly requests: readonly AgentRequestSnapshot[]
}

/**
 * The command one comment round writes with. It saves every reply and completes the requests the
 * round served in one go.
 * @riviere-role main
 */
export interface CommentRoundCommands {
  readonly nowIso: string
  readonly answerCommentRound: Pick<AnswerCommentRound, 'execute'>
}

/**
 * The replies could not be read as replies, so nothing about the comments is known and nothing is
 * written. The refusals name what is wrong with the answer, because the agent has to write it again.
 * @riviere-role cli-error
 */
export class UnreadableCommentReplies extends Error {
  constructor(issues: readonly string[]) {
    super(`The replies to the comments could not be read: ${issues.join('; ')}`)
    this.name = 'UnreadableCommentReplies'
  }
}

/**
 * An answer that replies to nothing would complete the requests the prompt served and leave every
 * comment on the page unanswered, which is the wait this loop exists to end.
 * @riviere-role cli-error
 */
export class CommentRepliesAreEmpty extends Error {
  constructor() {
    super('The answer replies to no comment, so the person is still waiting on every one of them.')
    this.name = 'CommentRepliesAreEmpty'
  }
}

/**
 * A reply to a thread the person has already resolved, so the thread takes no answer.
 * @riviere-role cli-error
 */
export class CommentThreadIsNotOpen extends Error {
  constructor(threadId: string) {
    super(`Thread ${threadId} is resolved, so it takes no reply and nothing was written.`)
    this.name = 'CommentThreadIsNotOpen'
  }
}

/**
 * A reply to an id the prompt never showed, so the agent is answering something the person did not
 * ask it about.
 * @riviere-role cli-error
 */
export class CommentThreadNotInPrompt extends Error {
  constructor(threadId: string) {
    super(`The prompt names no thread ${threadId}, so nothing was written.`)
    this.name = 'CommentThreadNotInPrompt'
  }
}

/**
 * Whether the bridge models the failure as a reply the agent can rewrite, rather than one nobody
 * expected. A reply the bridge refuses is printed as the one sentence it is.
 * @riviere-role main
 */
export function isCommentReplyRefusal(error: unknown): error is Error {
  return [
    CommentRepliesAreEmpty,
    CommentThreadIsNotOpen,
    CommentThreadNotInPrompt,
    PassageNotReplaceableError,
    UnreadableCommentReplies,
  ].some((refusal) => error instanceof refusal)
}

/**
 * One change the agent made in the document a comment is on: the exact words it took out, and the
 * words that are there now.
 * @riviere-role main
 */
export interface CommentEdit {
  readonly passage: string
  readonly replacement: string
}

/** @riviere-role main */
export interface CommentReply {
  readonly threadId: string
  readonly body: string
  readonly edits: readonly CommentEdit[]
}

/**
 * The comment round one epic waits on the agent for, or nothing when the person is not waiting on
 * the agent at all. A request the person raised is work only while a comment on the document still
 * waits for an answer: a request nobody can answer would be a request the bridge served by closing
 * it.
 * @riviere-role main
 */
export function pendingCommentWorkOf(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
}): CommentWorkPending | undefined {
  const requests = input.workspace.agentRequests.filter((request) =>
    servedByCommentLoop(request.job),
  )
  if (requests.length === 0 || openThreadsOf(input.workspace.threads).length === 0) {
    return undefined
  }
  return {
    working: {
      epicSlug: input.epicSlug,
      title: input.workspace.epic.title,
      summary: input.workspace.epic.summary,
      stage: input.workspace.epic.stage,
    },
    documents: input.workspace.documents,
    threads: input.workspace.threads,
    requests,
  }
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
 * The prompt the comment round is answered from. It has every open thread with the passage it was
 * written on, the documents those threads are on as they are now, the rules for a reply and the shape
 * of the answer.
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
    'The person has written to you about it. These are the comments on it that are still open, in the order they were written. Each quotes the passage it was written on, then every message in the thread, oldest first, with who wrote it.',
    '',
    ...openThreads.flatMap(threadLines),
    'These are the documents the comments are on, as they are now.',
    '',
    ...pending.documents
      .filter((document) => openThreads.some((thread) => thread.docType === document.docType))
      .flatMap(documentLines),
    ...rulesLines('The rules for every stage:', rules.sharedRules),
    ...rulesLines('The rules for a reply:', rules.commentRules),
    'Answer with JSON only, in the shape {"replies":[{"threadId":"<the id of a thread above>","body":"<what you answer>","edits":[{"replace":"<the exact words of the document>","with":"<the new words>"}]}]}.',
    'Reply to each thread above that waits on you, and to no thread that is not named above.',
    'Change a document with "edits", and leave "edits" out of a reply that changes nothing.',
    'Each edit changes the document its thread is on. Copy the words after "replace" exactly, with their line breaks. They have to be in the document once. An approved document can’t be changed.',
  ].join('\n')
}

/**
 * The replies the answer carries, read whole before any of them is written. Every reply is checked
 * against the threads the prompt showed, so an answer the person did not ask for writes nothing at
 * all rather than half of itself.
 * @riviere-role main
 */
export async function writeCommentReplies(input: {
  readonly pending: CommentWorkPending
  readonly commands: CommentRoundCommands
  readonly answer: unknown
}): Promise<void> {
  await input.commands.answerCommentRound.execute({
    epicSlug: input.pending.working.epicSlug,
    replies: repliesCheckedAgainstPrompt(input.pending, repliesOf(input.answer)),
    servedRequests: input.pending.requests,
    nowIso: input.commands.nowIso,
  })
}

function openThreadsOf(
  threads: readonly CommentThreadSnapshot[],
): readonly CommentThreadSnapshot[] {
  return threads.filter((thread) => thread.status === 'open')
}

function repliesCheckedAgainstPrompt(
  pending: CommentWorkPending,
  replies: readonly CommentReply[],
): readonly CommentReply[] {
  for (const reply of replies) {
    requireOpenThreadInPrompt(pending, reply.threadId)
  }
  return replies
}

function requireOpenThreadInPrompt(pending: CommentWorkPending, threadId: string): void {
  const thread = pending.threads.find((candidate) => candidate.id === threadId)
  if (thread === undefined) {
    throw new CommentThreadNotInPrompt(threadId)
  }
  if (thread.status !== 'open') {
    throw new CommentThreadIsNotOpen(threadId)
  }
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
  if (thread.messages.at(-1)?.author !== 'human') {
    return []
  }
  return ['The person wrote last in this thread, so it waits on your reply.']
}

function repliesOf(answer: unknown): readonly CommentReply[] {
  const candidateReplies = repliesOfAnswer(answer)
  if (candidateReplies.length === 0) {
    throw new CommentRepliesAreEmpty()
  }
  return candidateReplies.map(replyOf)
}

function repliesOfAnswer(answer: unknown): readonly unknown[] {
  if (!isRecord(answer)) {
    throw new UnreadableCommentReplies(['the answer is not a JSON object.'])
  }
  const replies = answer['replies']
  if (!Array.isArray(replies)) {
    throw new UnreadableCommentReplies(['the answer carries no list of replies.'])
  }
  return replies
}

function replyOf(candidate: unknown, position: number): CommentReply {
  if (!isRecord(candidate)) {
    throw new UnreadableCommentReplies([`reply ${String(position + 1)} is not a JSON object.`])
  }
  const threadId = candidate['threadId']
  if (typeof threadId !== 'string' || threadId.length === 0) {
    throw new UnreadableCommentReplies([`reply ${String(position + 1)} names no thread.`])
  }
  const body = candidate['body']
  if (typeof body !== 'string' || body.length === 0) {
    throw new UnreadableCommentReplies([`reply ${String(position + 1)} says nothing.`])
  }
  return { threadId, body, edits: editsOf(candidate['edits'], position) }
}

function editsOf(candidate: unknown, position: number): readonly CommentEdit[] {
  if (candidate === undefined) {
    return []
  }
  if (!Array.isArray(candidate)) {
    throw new UnreadableCommentReplies([
      `the edits of reply ${String(position + 1)} are not a list.`,
    ])
  }
  return candidate.map((edit) => editOf(edit, position))
}

function editOf(candidate: unknown, position: number): CommentEdit {
  const passage = isRecord(candidate) ? candidate['replace'] : undefined
  const replacement = isRecord(candidate) ? candidate['with'] : undefined
  if (typeof passage !== 'string' || passage === '' || typeof replacement !== 'string') {
    throw new UnreadableCommentReplies([
      `an edit of reply ${String(position + 1)} has to have "replace" with the words it changes, and "with" with the new words.`,
    ])
  }
  return { passage, replacement }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
