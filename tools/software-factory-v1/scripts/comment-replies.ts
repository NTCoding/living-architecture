import {
  CommentThreadResolvedError,
  PassageAnchor,
  PassageNotReplaceableError,
} from '@software-factory/planning-domain-model'
import type {
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type {
  AnswerCommentRound,
  AnswerCommentRoundInput,
} from '@software-factory/planning-use-cases'
import { isLater, openThreadsOf, waitsOnAgent, type CommentWorkPending } from './comment-work'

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
 * The answer is about an earlier version of the work. The agent reads the work as it is now before it
 * answers again, because a reply that ignores the newest message looks like the person wasn't heard.
 * @riviere-role cli-error
 */
export class CommentAnswerIsOutdated extends Error {
  constructor(reason: string) {
    super(
      `${reason} Nothing was saved. This is the work as it is now. Read it and write the whole answer again.`,
    )
    this.name = 'CommentAnswerIsOutdated'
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
    CommentAnswerIsOutdated,
    CommentMessageTooLong,
    CommentPassageNotFound,
    CommentRepliesAreEmpty,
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
  /** When the newest change was made that the agent has read. */
  readonly readUntil: string
  /** The types of the changed documents that the prompt told the agent to read again. */
  readonly reviewed: readonly unknown[]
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
  const answer = roundAnswerOf(input.answer)
  requireCurrentAnswer(pending, answer)
  requireReplies(pending, answer)
  answer.replies.forEach((reply) => requireWritableReply(pending, reply))
  await commands.answerCommentRound.execute({
    epicSlug: pending.working.epicSlug,
    checkedAgainst: { documents: pending.documents, threads: pending.threads },
    replies: answer.replies,
    comments: answer.comments.map((comment) => commentOnDocument(pending, comment)),
    servedRequests: servedRequestsOf(pending, answer),
    nowIso: commands.nowIso,
  })
}

/**
 * The requests that the answer deals with. A comment without a reply still waits, and so does a
 * document that the person changed after the agent read it. "Notify agent" can be pressed while the
 * agent is writing a reply. The prompt didn't list the changed document then, so it still waits too.
 */
function servedRequestsOf(
  pending: CommentWorkPending,
  { replies, readUntil, reviewed }: CommentRoundAnswer,
): readonly AgentRequestSnapshot[] {
  const repliedTo = replies.map(({ threadId }) => threadId)
  const everyCommentHasReply = openThreadsOf(pending.threads)
    .filter(waitsOnAgent)
    .every(({ id }) => repliedTo.includes(id))
  const readNewestVersion = pending.changedDocuments.every(
    ({ docType, updatedAt }) => reviewed.includes(docType) && !isLater(updatedAt, readUntil),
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
      messages.filter(({ createdAt }) => !isLater(createdAt, readUntil)).at(-1)?.author === 'human',
  )
  if (replies.length === 0 && waitedWhenRead) {
    throw new CommentRepliesAreEmpty()
  }
}

/**
 * An answer counts for what the agent has read. A time that isn't from the prompt tells nothing about
 * that, and a reply to a thread with a newer message would hide that message.
 */
function requireCurrentAnswer(
  pending: CommentWorkPending,
  { replies, readUntil }: CommentRoundAnswer,
): void {
  if (Number.isNaN(Date.parse(readUntil)) || isLater(readUntil, pending.readUntil)) {
    throw new CommentAnswerIsOutdated('The answer needs the "readUntil" of the prompt.')
  }
  const changed = pending.threads
    .filter(({ id }) => replies.some(({ threadId }) => threadId === id))
    .filter((thread) => hasNewMessage(thread, readUntil))
  if (changed.length > 0) {
    throw new CommentAnswerIsOutdated(
      `The person wrote again in ${changed.map(({ id }) => id).join(' and ')} while you were writing.`,
    )
  }
}

function hasNewMessage({ messages }: CommentThreadSnapshot, readUntil: string): boolean {
  return messages.some(
    ({ author, createdAt }) => author === 'human' && isLater(createdAt, readUntil),
  )
}

function requireWritableReply(pending: CommentWorkPending, { threadId, body }: CommentReply): void {
  if (!pending.threads.some(({ id }) => id === threadId)) {
    throw new CommentThreadNotInPrompt(threadId)
  }
  requireShort(`The reply to ${threadId}`, body)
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
  const anchored = pending.changedDocuments
    .map((document) => ({ document, anchor: anchorIn(document, passage) }))
    .find(({ document, anchor }) =>
      PassageAnchor.fromSnapshot(anchor).isInOnePlaceOf(document.markdown),
    )
  if (anchored === undefined) {
    throw new CommentPassageNotFound(passage)
  }
  return { docType: anchored.document.docType, anchor: anchored.anchor, body }
}

/** The passage under the last heading that it comes after. */
function anchorIn(
  { markdown, title }: PlanningDocumentSnapshot,
  passage: string,
): TextPassageAnchor {
  const anchor = { quote: passage, prefix: '', suffix: '', headingPath: title }
  const lines = markdown.split('\n')
  const headingLine = lines.findLastIndex(
    (line, position) =>
      line.startsWith('#') &&
      PassageAnchor.fromSnapshot(anchor).stateIn(lines.slice(position + 1).join('\n')) ===
        'attached',
  )
  const heading = lines[headingLine]
  return heading === undefined
    ? anchor
    : { ...anchor, headingPath: heading.replace(/^#+/u, '').trim() }
}

function roundAnswerOf(answer: unknown): CommentRoundAnswer {
  if (!isRecord(answer)) {
    throw new UnreadableCommentReplies(['the answer is not a JSON object.'])
  }
  const { readUntil, reviewed, replies, comments = [] } = answer
  if (!Array.isArray(replies)) {
    throw new UnreadableCommentReplies(['the answer carries no list of replies.'])
  }
  if (!Array.isArray(comments)) {
    throw new UnreadableCommentReplies(['"comments" is not a list.'])
  }
  if (!Array.isArray(reviewed)) {
    throw new UnreadableCommentReplies(['"reviewed" is missing. Copy it from the prompt.'])
  }
  return {
    readUntil: String(readUntil),
    reviewed,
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
