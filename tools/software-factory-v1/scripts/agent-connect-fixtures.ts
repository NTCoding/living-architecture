import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  DocumentRevision,
  PLANNING_DOCUMENT_TYPES,
  type AgentRequestJob,
  type AgentRequestSnapshot,
  type CommentMessageSnapshot,
  type CommentThreadSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStageQuestions,
  type ThreadAnchorState,
  type ThreadStatus,
} from '@software-factory/planning-published-language'
import { EpicWorkspaceLoader, GetEpicWorkspace } from '@software-factory/planning-use-cases'
import {
  GitFilesystemPlanningStorageClient,
  readGitPrdQuestionsFiles,
} from '@software-factory/planning-use-cases/node'
import {
  runAgentConnect,
  type AgentConnectInput,
  type AgentConnectPass,
  type AgentConnectWait,
} from './agent-connect'
import type { AgentPresenceBeacon } from './agent-presence-beacon'
import type { PrintedPrompts } from './printed-prompts'

export const EPIC_SLUG = 'agent-connect-check'
export const WAITING_EPIC_SLUG = 'agent-connect-next'
export const STAGE_DIRECTORY = 'problem-definition'
export const PRODUCED_DOC_TYPE = 'problem-definition'
export const ANSWER_FILE_PREFIX = 'Answer file: '
export const QUESTION_ANSWER_FILE_NAME = '.agent-answer.json'
export const DOCUMENT_ANSWER_FILE_NAME = '.agent-answer.md'
export const OPENING_QUESTIONS_PROMPT_LINE =
  'Write the 4 questions this stage opens on, for this epic.'
export const DRAFT_ANSWER_PROMPT_LINE = 'Answer with the document itself, as markdown:'
export const COMMENT_PROMPT_LINE =
  'The person has written to you about it. These are the comments on it that are still open, in the order they were written. Each quotes the passage it was written on, then every message in the thread, oldest first, with who wrote it.'

const PASSAGE_QUOTE = 'Maintainers wait for a stage, and the agent writes it.'
const THREAD_HEADING_PATH = 'The problem'

export const DRAFT_MARKDOWN = [
  '# Problem Definition: Agent Connect Check',
  '',
  '## The problem',
  '',
  'Maintainers wait for a stage, and the agent writes it, and the person reads it back.',
  '',
].join('\n')

export const OPENING_ROUND_ANSWER = {
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'The draft names them.' },
    { id: 'q-what', question: 'What goes wrong?', why: 'The draft names it.' },
    { id: 'q-where', question: 'Where does it happen?', why: 'The draft says where.' },
    { id: 'q-why', question: 'Why does it matter?', why: 'The draft says why.' },
  ],
}

export const SHORT_ROUND_ANSWER = {
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'The draft names them.' },
    { id: 'q-what', question: 'What goes wrong?', why: 'The draft names it.' },
  ],
}

export const WAITING_EPIC_SEED: EpicSeed = {
  slug: WAITING_EPIC_SLUG,
  questions: [],
  job: 'stage-moved',
}

class AnswerFileNotPrinted extends Error {
  constructor(lines: readonly string[]) {
    super(`The run printed no answer file. It said:\n\n${lines.join('\n')}`)
    this.name = 'AnswerFileNotPrinted'
  }
}

class UnexpectedWait extends Error {
  constructor() {
    super('The bridge waited when the run should have ended.')
    this.name = 'UnexpectedWait'
  }
}

/**
 * A wait that fails the run if the bridge reaches it, so a spec can prove the bridge ended once it
 * had something to print.
 */
export function waitThatEndsTheRun(): AgentConnectWait {
  return {
    untilNextLook: async () => {
      throw new UnexpectedWait()
    },
  }
}

export interface RecordingPresence extends AgentPresenceBeacon {
  readonly looks: () => number
}

export function recordingPresence(): RecordingPresence {
  const looks = { count: 0 }
  return {
    looks: () => looks.count,
    recordSeen: () => {
      looks.count += 1
    },
  }
}

const PRINTED_PROMPTS = new Map<string, string>()

/** The prompts that the runs of one spec have printed. */
export const printedPrompts: PrintedPrompts = {
  remember: (answerPath, prompt) => {
    PRINTED_PROMPTS.set(answerPath, prompt)
  },
  isNewest: (answerPath, prompt) => PRINTED_PROMPTS.get(answerPath) === prompt,
}

export function runBridge(
  input: Omit<AgentConnectInput, 'presence' | 'prompts'>,
): Promise<AgentConnectPass> {
  return runAgentConnect({ ...input, presence: recordingPresence(), prompts: printedPrompts })
}

export function runInDirectory(artifactsDirectory: string): Promise<AgentConnectPass> {
  return runBridge({ argv: ['--artifacts-dir', artifactsDirectory], environment: {} })
}

export interface SeededEpic {
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
  readonly slug: string
}

export interface EpicSeed {
  readonly slug?: string
  readonly questions: readonly PlanningStageQuestions[]
  readonly job: AgentRequestJob
  readonly threads?: readonly CommentThreadSnapshot[]
}

interface EpicRecordSeed {
  readonly slug: string
  readonly questions: readonly PlanningStageQuestions[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentRequests: readonly AgentRequestSnapshot[]
  readonly producedDocumentMarkdown: string | undefined
}

const tempDirectories: string[] = []

export function makeTempDir(prefix: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), prefix))
  tempDirectories.push(directory)
  return directory
}

export function removeTempDirectories(): void {
  for (const directory of tempDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
}

export function emptyPlanningDirectory(): string {
  const artifactsDirectory = path.join(makeTempDir('sf-agent-connect-empty-'), 'PRDs')
  mkdirSync(artifactsDirectory, { recursive: true })
  return artifactsDirectory
}

function documentSnapshot(
  epicSlug: string,
  docType: PlanningDocumentType,
  producedDocumentMarkdown: string | undefined,
): PlanningDocumentSnapshot {
  if (docType === PRODUCED_DOC_TYPE) {
    return producedDocumentSnapshot(epicSlug, producedDocumentMarkdown)
  }
  return approvedDocumentSnapshot(epicSlug, docType)
}

function producedDocumentSnapshot(
  epicSlug: string,
  markdown: string | undefined,
): PlanningDocumentSnapshot {
  const content = markdown ?? agreedMarkdownOf(PRODUCED_DOC_TYPE)
  return {
    epicSlug,
    docType: PRODUCED_DOC_TYPE,
    title: PRODUCED_DOC_TYPE,
    markdown: content,
    revision: DocumentRevision.fromContent(content).toString(),
    status: markdown === undefined ? 'missing' : 'draft',
    updatedAt: '2026-12-05T09:00:00.000Z',
  }
}

function approvedDocumentSnapshot(
  epicSlug: string,
  docType: PlanningDocumentType,
): PlanningDocumentSnapshot {
  const markdown = agreedMarkdownOf(docType)
  return {
    epicSlug,
    docType,
    title: docType,
    markdown,
    revision: DocumentRevision.fromContent(markdown).toString(),
    status: 'approved',
    updatedAt: '2026-12-05T09:00:00.000Z',
  }
}

function agreedMarkdownOf(docType: PlanningDocumentType): string {
  return `# ${docType}\n\nAgreed before this stage.\n`
}

async function seedEpicRecord(
  artifactsDirectory: string,
  seed: EpicRecordSeed,
): Promise<SeededEpic> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  await storage.saveEpicRecord(
    {
      epic: {
        slug: seed.slug,
        code: `EP-${String((await storage.listEpicRecords()).length + 1)}`,
        title: 'Agent Connect Check',
        summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
        stage: STAGE_DIRECTORY,
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: '2026-12-05T09:00:00.000Z',
      },
      documents: PLANNING_DOCUMENT_TYPES.map((docType) =>
        documentSnapshot(seed.slug, docType, seed.producedDocumentMarkdown),
      ),
      threads: seed.threads,
      agentEdits: [],
      questions: seed.questions,
      agentRequests: seed.agentRequests,
    },
    { kind: 'create-new' },
  )
  return { artifactsDirectory, storage, slug: seed.slug }
}

export async function seedEpicIn(artifactsDirectory: string, seed: EpicSeed): Promise<SeededEpic> {
  return seedEpicRecord(artifactsDirectory, {
    slug: seed.slug ?? EPIC_SLUG,
    questions: seed.questions,
    threads: seed.threads ?? [],
    agentRequests: [{ job: seed.job, stage: STAGE_DIRECTORY }],
    producedDocumentMarkdown: undefined,
  })
}

export async function seedEpic(seed: EpicSeed): Promise<SeededEpic> {
  return seedEpicIn(path.join(makeTempDir('sf-agent-connect-'), 'PRDs'), seed)
}

/**
 * An epic whose produced document is already a draft, so nothing about the stage waits on the agent,
 * and whose comments and requests are the whole of what the epic waits on it for.
 */
export async function seedCommentedEpic(seed: {
  readonly agentRequests: readonly AgentRequestSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
}): Promise<SeededEpic> {
  return seedEpicRecord(path.join(makeTempDir('sf-agent-connect-comments-'), 'PRDs'), {
    slug: EPIC_SLUG,
    questions: [],
    threads: seed.threads,
    agentRequests: seed.agentRequests,
    producedDocumentMarkdown: DRAFT_MARKDOWN,
  })
}

export function personMessage(id: string, body: string, createdAt: string): CommentMessageSnapshot {
  return { id, author: 'human', body, createdAt }
}

export function agentMessage(id: string, body: string, createdAt: string): CommentMessageSnapshot {
  return { id, author: 'agent', body, createdAt }
}

export function commentThreadOf(seed: {
  readonly id: string
  readonly messages: readonly CommentMessageSnapshot[]
  readonly status?: ThreadStatus
  readonly anchorState?: ThreadAnchorState
  readonly docType?: PlanningDocumentType
  readonly quote?: string
  readonly headingPath?: string
}): CommentThreadSnapshot {
  const createdAt = seed.messages[0]?.createdAt ?? '2026-12-05T09:10:00.000Z'
  return {
    id: seed.id,
    epicSlug: EPIC_SLUG,
    docType: seed.docType ?? PRODUCED_DOC_TYPE,
    anchor: {
      quote: seed.quote ?? PASSAGE_QUOTE,
      prefix: 'before ',
      suffix: ' after',
      headingPath: seed.headingPath ?? THREAD_HEADING_PATH,
    },
    anchorState: seed.anchorState ?? 'attached',
    status: seed.status ?? 'open',
    messages: seed.messages,
    createdAt,
    updatedAt: seed.messages.at(-1)?.createdAt ?? createdAt,
  }
}

function answeredQuestion(id: string, round: number, question: string, answer: string) {
  return { id, round, question, answer, answeredAt: '2026-12-05T09:02:00.000Z' }
}

function openedQuestions(): PlanningStageQuestions {
  return {
    epicSlug: EPIC_SLUG,
    stage: STAGE_DIRECTORY,
    updatedAt: '2026-12-05T09:01:00.000Z',
    questions: [
      answeredQuestion('q-who', 1, 'Who has the problem?', 'Maintainers who wait on every stage.'),
      answeredQuestion('q-what', 1, 'What goes wrong?', 'Nothing says what to write next.'),
      answeredQuestion('q-where', 1, 'Where does it happen?', 'In the planning run.'),
      answeredQuestion('q-why', 1, 'Why does it matter?', 'The wait is invisible.'),
    ],
  }
}

export function followedUpQuestions(): PlanningStageQuestions {
  const opening = openedQuestions()
  return {
    ...opening,
    updatedAt: '2026-12-05T09:03:00.000Z',
    questions: [
      ...opening.questions,
      answeredQuestion('q-signs-off', 2, 'Who signs off?', 'The maintainer who owns it.'),
      answeredQuestion('q-noticed', 2, 'When did you notice it?', 'On the first lonely epic.'),
    ],
  }
}

export function answerPathPrintedIn(lines: readonly string[]): string {
  const printed = lines.find((line) => line.startsWith(ANSWER_FILE_PREFIX))
  if (printed === undefined) {
    throw new AnswerFileNotPrinted(lines)
  }
  return printed.slice(ANSWER_FILE_PREFIX.length)
}

export function answerFileLineOf(artifactsDirectory: string, epicSlug: string): string {
  return answerFileLineIn(artifactsDirectory, epicSlug, QUESTION_ANSWER_FILE_NAME)
}

export function documentAnswerFileLineIn(artifactsDirectory: string, epicSlug: string): string {
  return answerFileLineIn(artifactsDirectory, epicSlug, DOCUMENT_ANSWER_FILE_NAME)
}

function answerFileLineIn(artifactsDirectory: string, epicSlug: string, fileName: string): string {
  return `${ANSWER_FILE_PREFIX}${path.join(artifactsDirectory, epicSlug, fileName)}`
}

export function writeAnswer(answerPath: string, answer: unknown): void {
  writeFileSync(answerPath, JSON.stringify(answer))
}

export function writeDocument(answerPath: string, document: string): void {
  writeFileSync(answerPath, document)
}

export async function questionsReadFrom(seeded: SeededEpic) {
  return readGitPrdQuestionsFiles(path.join(seeded.artifactsDirectory, seeded.slug))
}

export async function workspaceOf(seeded: SeededEpic) {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(seeded.storage)).execute({
    epicSlug: seeded.slug,
  })
}
