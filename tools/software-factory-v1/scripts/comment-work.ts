import type {
  AgentRequestJob,
  AgentRequestSnapshot,
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type {
  EpicWorkspaceQueryModel,
  ReplyToCommentThread,
} from '@software-factory/planning-use-cases'
import type { AgentRequestCompletion } from './agent-request-completion'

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
 * The whole of one comment round, read once: the epic it is asked on, every thread the epic holds,
 * and the requests the person raised that this round serves. The prompt is written from this, and so
 * is the answer, so a reply the agent writes by hand lands exactly where the prompt said it would.
 * @riviere-role main
 */
export interface CommentWorkPending {
  readonly working: CommentWorkUnderWork
  readonly threads: readonly CommentThreadSnapshot[]
  readonly requests: readonly AgentRequestSnapshot[]
}

/**
 * The commands one comment round writes with: the reply the person reads on the page, and the
 * completion of the requests the round served.
 * @riviere-role main
 */
export interface CommentWorkPorts extends AgentRequestCompletion {
  readonly nowIso: string
  readonly replyToCommentThread: Pick<ReplyToCommentThread, 'execute'>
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
    UnreadableCommentReplies,
  ].some((refusal) => error instanceof refusal)
}

/** @riviere-role main */
export interface CommentReply {
  readonly threadId: string
  readonly body: string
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
    threads: input.workspace.threads,
    requests,
  }
}

/**
 * The prompt the comment round is answered from. The comments are the whole of what the agent is
 * asked to answer, so the epic is named, every thread that still waits is quoted with the passage it
 * was written on and every message in it, and the answer is spelled out: a model reading this needs
 * nothing else.
 * @riviere-role main
 */
export function commentWorkPromptOf(pending: CommentWorkPending): string {
  return [
    `You are the planning agent for one epic, and the epic has reached ${pending.working.stage}.`,
    '',
    'The epic, as the person wrote it:',
    `Title: ${pending.working.title}`,
    `Summary: ${pending.working.summary}`,
    '',
    'The person has written to you about it. These are the comments on it that are still open, in the order they were written. Each quotes the passage it was written on, then every message in the thread, oldest first, with who wrote it.',
    '',
    ...openThreadsOf(pending.threads).flatMap(threadLines),
    'Answer with JSON only, in the shape {"replies":[{"threadId":"<the id of a thread above>","body":"<what you answer>"}]}.',
    'Reply to each thread above that waits on you, and to no thread that is not named above. The answer carries your replies and nothing else: the documents themselves are the person’s to change.',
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
  readonly ports: CommentWorkPorts
  readonly answer: unknown
}): Promise<void> {
  const replies = repliesCheckedAgainstPrompt(input.pending, repliesOf(input.answer))
  await writeRepliesBesideThreads({ pending: input.pending, ports: input.ports, replies })
  await completeServedRequests(input.pending, input.ports)
}

async function writeRepliesBesideThreads(input: {
  readonly pending: CommentWorkPending
  readonly ports: CommentWorkPorts
  readonly replies: readonly CommentReply[]
}): Promise<void> {
  for (const reply of input.replies) {
    await input.ports.replyToCommentThread.execute({
      epicSlug: input.pending.working.epicSlug,
      threadId: reply.threadId,
      author: 'agent',
      body: reply.body,
      nowIso: input.ports.nowIso,
    })
  }
}

/**
 * The requests the round served are complete once the replies are written. Every request the person
 * raised for these comments is completed together, because one round of replies answers all of them:
 * completing one and leaving the other would ask the same replies again, and the agent would answer
 * its own words.
 */
async function completeServedRequests(
  pending: CommentWorkPending,
  ports: CommentWorkPorts,
): Promise<void> {
  for (const request of pending.requests) {
    await ports.completeAgentRequest.execute({
      epicSlug: pending.working.epicSlug,
      job: request.job,
      stage: request.stage,
    })
  }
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
  return { threadId, body }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
