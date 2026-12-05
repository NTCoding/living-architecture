import {
  parseMilestoneTicketGroup,
  type MilestoneTicketGroup,
} from '@software-factory/issue-tracking-published-language'
import {
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  parsePlanningStageQuestions,
  type CommentThreadSnapshot,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { httpJson, jsonIn } from './rehearse-processes'

const ANSWER_FILE_MARKER = 'Answer file: '
const ANSWER_FILE_SUFFIXES = ['.agent-answer.json', '.agent-answer.md'] as const

/**
 * The part of one epic's workspace the rehearsal reads: the epic itself, the documents, the comment
 * threads written about them, and the question rounds of every stage. Nothing else the page answers
 * with is a row's evidence, so nothing else is read.
 * @riviere-role external-client-model
 */
export interface RehearsalEpicWorkspace {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
}

/**
 * Whether an epic was created, said as the two things the API can answer with rather than as an
 * epic that may or may not be there.
 * @riviere-role external-client-model
 */
export type CreatedEpic =
  | { readonly created: true; readonly epic: EpicSnapshot }
  | { readonly created: false; readonly status: number; readonly text: string }

/**
 * An answer that is not the shape the rehearsal reads. It names what answered and which part did not
 * match, so a row that fails says which member of the answer was wrong instead of failing silently.
 * @riviere-role cli-error
 */
export class UnreadableApiAnswer extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnreadableApiAnswer'
  }
}

type ParsedAnswer<Parsed> =
  | { readonly success: true; readonly data: Parsed }
  | { readonly success: false; readonly issues: readonly string[] }

/**
 * One epic's workspace, parsed once at the boundary so every row reads a typed value instead of a
 * property name that may not be there.
 * @riviere-role external-client-service
 */
export function epicWorkspaceIn(
  epicSlug: string,
  status: number,
  answerText: string,
): RehearsalEpicWorkspace {
  const answeredBy = `GET /api/epics/${epicSlug}`
  if (status !== 200) {
    throw new UnreadableApiAnswer(`${answeredBy} answered ${String(status)}: ${answerText}`)
  }
  const members = membersIn(jsonIn(answerText, answeredBy), answeredBy)
  return {
    epic: parsedIn(parseEpicSnapshot(memberIn(members, 'epic', answeredBy)), 'epic', answeredBy),
    documents: arrayMemberIn(members, 'documents', answeredBy).map((document) =>
      parsedIn(parsePlanningDocumentSnapshot(document), 'planning document', answeredBy),
    ),
    threads: arrayMemberIn(members, 'threads', answeredBy).map((thread) =>
      parsedIn(parseCommentThreadSnapshot(thread), 'comment thread', answeredBy),
    ),
    questions: arrayMemberIn(members, 'questions', answeredBy).map((questions) =>
      parsedIn(parsePlanningStageQuestions(questions), 'planning questions', answeredBy),
    ),
  }
}

/**
 * One epic's workspace, fetched from a run and parsed once, so every row reads a typed value.
 * @riviere-role external-client-service
 */
export async function epicWorkspaceAt(
  address: string,
  epicSlug: string,
): Promise<RehearsalEpicWorkspace> {
  const answer = await httpJson(`${address}/api/epics/${epicSlug}`)
  return epicWorkspaceIn(epicSlug, answer.status, answer.text)
}

/**
 * The epic the API answered a create with, or the refusal it answered with instead.
 * @riviere-role external-client-service
 */
export function createdEpicIn(status: number, answerText: string): CreatedEpic {
  const answeredBy = 'POST /api/epics'
  if (status !== 200) {
    return { created: false, status, text: answerText }
  }
  return {
    created: true,
    epic: parsedIn(parseEpicSnapshot(jsonIn(answerText, answeredBy)), 'created epic', answeredBy),
  }
}

/**
 * The milestone tickets the API listed for one epic. A run with no milestone tickets listed answers
 * with no groups, which is a row that has nothing to show rather than a fault in the answer.
 * @riviere-role external-client-service
 */
export function milestoneTicketGroupsIn(
  answeredBy: string,
  body: unknown,
): readonly MilestoneTicketGroup[] {
  if (body === undefined) {
    return []
  }
  const milestones = membersIn(body, answeredBy).get('milestones')
  if (milestones === undefined || !Array.isArray(milestones)) {
    return []
  }
  return milestones.map((group) =>
    parsedIn(parseMilestoneTicketGroup(group), 'milestone ticket group', answeredBy),
  )
}

/**
 * The answer file a command printed, which is the file the agent writes its answer into.
 * @riviere-role external-client-service
 */
export function answerFileNamedIn(stdout: string): string | undefined {
  const line = stdout.split('\n').find((candidate) => candidate.startsWith(ANSWER_FILE_MARKER))
  return line === undefined ? undefined : line.slice(ANSWER_FILE_MARKER.length).trim()
}

/**
 * The answer file a refusal printed, which is the file an agent has to rewrite. A file the refusal
 * named but that is no longer there is not a refused answer.
 * @riviere-role external-client-service
 */
export function refusedAnswerFileIn(
  stdout: string,
  stillThere: (file: string) => boolean,
): string | undefined {
  const named = stdout
    .split('\n')
    .flatMap((line) => line.split(' '))
    .find((word) => ANSWER_FILE_SUFFIXES.some((suffix) => word.trim().endsWith(suffix)))
  if (named === undefined) {
    return undefined
  }
  const file = named.trim()
  return stillThere(file) ? file : undefined
}

/**
 * The first line of what a command printed, said as one line so the row about it reads as a sentence.
 * @riviere-role external-client-service
 */
export function firstLineOf(text: string): string {
  const line = text.split('\n').find((candidate) => candidate.trim().length > 0)
  return line === undefined ? '' : line.trim()
}

function membersIn(answer: unknown, answeredBy: string): ReadonlyMap<string, unknown> {
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) {
    throw new UnreadableApiAnswer(`${answeredBy} is not the JSON object the page answers with.`)
  }
  return new Map<string, unknown>(Object.entries(answer))
}

function memberIn(
  members: ReadonlyMap<string, unknown>,
  member: string,
  answeredBy: string,
): unknown {
  const found = members.get(member)
  if (found === undefined) {
    throw new UnreadableApiAnswer(`${answeredBy} holds no ${member}, so no row can read it.`)
  }
  return found
}

function arrayMemberIn(
  members: ReadonlyMap<string, unknown>,
  member: string,
  answeredBy: string,
): readonly unknown[] {
  const found = memberIn(members, member, answeredBy)
  if (!Array.isArray(found)) {
    throw new UnreadableApiAnswer(`${answeredBy} holds ${member} as something other than a list.`)
  }
  return found
}

function parsedIn<Parsed>(
  parsed: ParsedAnswer<Parsed>,
  member: string,
  answeredBy: string,
): Parsed {
  if (parsed.success) {
    return parsed.data
  }
  throw new UnreadableApiAnswer(`${answeredBy} answered ${member} as: ${parsed.issues.join('; ')}`)
}
