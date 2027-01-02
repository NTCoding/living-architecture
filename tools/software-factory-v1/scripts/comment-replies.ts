import {
  CommentThreadResolvedError,
  PassageNotReplaceableError,
} from '@software-factory/planning-domain-model'
import type {
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import type {
  AnswerCommentRound,
  AnswerCommentRoundInput,
} from '@software-factory/planning-use-cases'
import { openThreadsOf, waitsOnAgent, type CommentWorkPending } from './comment-work'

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
 * The person waits for a reply, but the answer has none.
 * @riviere-role cli-error
 */
export class CommentRepliesAreEmpty extends Error {
  constructor() {
    super('The answer replies to no comment, so the person is still waiting on every one of them.')
    this.name = 'CommentRepliesAreEmpty'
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
 * The person wrote again in a thread while the agent wrote its reply. The agent reads that first,
 * because a reply that ignores the newest message looks like the person wasn't heard.
 * @riviere-role cli-error
 */
export class CommentThreadHasNewMessage extends Error {
  constructor(input: {
    readonly threadId: string
    readonly newMessage: string
    readonly readUntil: string
  }) {
    super(
      `The person wrote again in ${input.threadId} while you were writing: "${input.newMessage}" Write a reply to all of it, with "readUntil":"${input.readUntil}".`,
    )
    this.name = 'CommentThreadHasNewMessage'
  }
}

/**
 * The words a comment of the agent is about aren't in the changed document once, so nobody can tell
 * where the comment belongs.
 * @riviere-role cli-error
 */
export class CommentPassageNotFound extends Error {
  constructor(passage: string) {
    super(`The passage "${passage}" has to be in the changed document exactly once.`)
    this.name = 'CommentPassageNotFound'
  }
}

const LONGEST_MESSAGE = 400

/**
 * The person reads a message in a narrow box beside the document, so a long one isn't accepted.
 * @riviere-role cli-error
 */
export class CommentMessageTooLong extends Error {
  constructor(message: string, body: string) {
    super(
      `${message} has ${String(body.length)} characters. Write at most ${String(LONGEST_MESSAGE)}.`,
    )
    this.name = 'CommentMessageTooLong'
  }
}

/**
 * Whether the bridge models the failure as a reply the agent can rewrite, rather than one nobody
 * expected. A reply the bridge refuses is printed as the one sentence it is.
 * @riviere-role main
 */
export function isCommentReplyRefusal(error: unknown): error is Error {
  return [
    CommentMessageTooLong,
    CommentPassageNotFound,
    CommentRepliesAreEmpty,
    CommentThreadHasNewMessage,
    CommentThreadNotInPrompt,
    CommentThreadResolvedError,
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

/** A comment the agent writes itself, on a document that the person changed. */
interface AgentComment {
  readonly passage: string
  readonly body: string
}

interface CommentRoundAnswer {
  /** An answer that leaves it out counts as one to everything that is there now. */
  readonly readUntil: string
  readonly replies: readonly CommentReply[]
  readonly comments: readonly AgentComment[]
}

/**
 * Saves the answer of the agent. Everything in it is checked first, so an answer that is refused
 * writes nothing at all.
 * @riviere-role main
 */
export async function writeCommentReplies(input: {
  readonly pending: CommentWorkPending
  readonly commands: CommentRoundCommands
  readonly answer: unknown
}): Promise<void> {
  const { pending, commands } = input
  const answer = roundAnswerOf(input.answer, pending)
  requireReplies(pending, answer)
  answer.replies.forEach((reply) => requireWritableReply(pending, reply, answer.readUntil))
  await commands.answerCommentRound.execute({
    epicSlug: pending.working.epicSlug,
    replies: answer.replies,
    comments: answer.comments.map((comment) => commentOnDocument(pending, comment)),
    servedRequests: servedRequestsOf(pending, answer),
    nowIso: commands.nowIso,
  })
}

/**
 * The requests that the answer deals with. A comment without a reply still waits, and so does a
 * document that the person changed after the agent read it.
 */
function servedRequestsOf(
  pending: CommentWorkPending,
  { replies, readUntil }: CommentRoundAnswer,
): readonly AgentRequestSnapshot[] {
  const repliedTo = replies.map(({ threadId }) => threadId)
  const everyCommentHasReply = openThreadsOf(pending.threads)
    .filter(waitsOnAgent)
    .every(({ id }) => repliedTo.includes(id))
  const readNewestVersion = pending.changedDocuments.every(
    ({ updatedAt }) => updatedAt <= readUntil,
  )
  return pending.requests.filter(({ job }) =>
    job === 'agent-notified' ? readNewestVersion : everyCommentHasReply,
  )
}

function requireReplies(
  pending: CommentWorkPending,
  { replies, readUntil }: CommentRoundAnswer,
): void {
  const waitedWhenRead = openThreadsOf(pending.threads).some(
    ({ messages }) =>
      messages.filter(({ createdAt }) => createdAt <= readUntil).at(-1)?.author === 'human',
  )
  if (replies.length === 0 && waitedWhenRead) {
    throw new CommentRepliesAreEmpty()
  }
}

function requireWritableReply(
  pending: CommentWorkPending,
  reply: CommentReply,
  readUntil: string,
): void {
  const thread = pending.threads.find(({ id }) => id === reply.threadId)
  if (thread === undefined) {
    throw new CommentThreadNotInPrompt(reply.threadId)
  }
  requireShort(`The reply to ${reply.threadId}`, reply.body)
  const newMessages = messagesAfter(thread, readUntil)
  if (newMessages.length > 0) {
    throw new CommentThreadHasNewMessage({
      threadId: thread.id,
      newMessage: newMessages.map(({ body }) => body).join(' '),
      readUntil: pending.readUntil,
    })
  }
}

function messagesAfter(
  thread: CommentThreadSnapshot,
  readUntil: string,
): CommentThreadSnapshot['messages'] {
  return thread.messages.filter(
    ({ author, createdAt }) => author === 'human' && createdAt > readUntil,
  )
}

function requireShort(message: string, body: string): void {
  if (body.length > LONGEST_MESSAGE) {
    throw new CommentMessageTooLong(message, body)
  }
}

function commentOnDocument(
  pending: CommentWorkPending,
  { passage, body }: AgentComment,
): NonNullable<AnswerCommentRoundInput['comments']>[number] {
  requireShort(`The comment on "${passage}"`, body)
  const document = pending.changedDocuments.find(
    ({ markdown }) => markdown.split(passage).length === 2,
  )
  if (document === undefined) {
    throw new CommentPassageNotFound(passage)
  }
  return {
    docType: document.docType,
    anchor: {
      quote: passage,
      prefix: '',
      suffix: '',
      headingPath: headingAbove(document, passage),
    },
    body,
  }
}

function headingAbove({ markdown, title }: PlanningDocumentSnapshot, passage: string): string {
  const heading = markdown
    .slice(0, markdown.indexOf(passage))
    .split('\n')
    .findLast((line) => line.startsWith('#'))
  return heading === undefined ? title : heading.replace(/^#+/u, '').trim()
}

function roundAnswerOf(answer: unknown, pending: CommentWorkPending): CommentRoundAnswer {
  if (!isRecord(answer)) {
    throw new UnreadableCommentReplies(['the answer is not a JSON object.'])
  }
  const { readUntil, replies, comments = [] } = answer
  if (!Array.isArray(replies)) {
    throw new UnreadableCommentReplies(['the answer carries no list of replies.'])
  }
  if (!Array.isArray(comments)) {
    throw new UnreadableCommentReplies(['"comments" is not a list.'])
  }
  return {
    readUntil: typeof readUntil === 'string' ? readUntil : pending.readUntil,
    replies: replies.map(replyOf),
    comments: comments.map(agentCommentOf),
  }
}

function agentCommentOf(candidate: unknown, position: number): AgentComment {
  const passage = isRecord(candidate) ? candidate['passage'] : undefined
  const body = isRecord(candidate) ? candidate['body'] : undefined
  if (typeof passage !== 'string' || passage === '' || typeof body !== 'string' || body === '') {
    throw new UnreadableCommentReplies([
      `comment ${String(position + 1)} has to have "passage" with words of the document, and "body" with what you found.`,
    ])
  }
  return { passage, body }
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
