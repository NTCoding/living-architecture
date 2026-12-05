import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  DocumentRevision,
  PLANNING_DOCUMENT_TYPES,
  type AgentRequestJob,
  type PlanningDocumentSnapshot,
  type PlanningStageQuestions,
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
  type AgentPresenceBeacon,
} from './agent-connect'

export const EPIC_SLUG = 'agent-connect-check'
export const WAITING_EPIC_SLUG = 'agent-connect-next'
export const STAGE_DIRECTORY = 'problem-definition'
export const PRODUCED_DOC_TYPE = 'problem-definition'
export const ANSWER_FILE_PREFIX = 'Answer file: '
export const ANSWER_FILE_NAME = '.agent-answer.json'
export const OPENING_QUESTIONS_PROMPT_LINE =
  'Write the 4 questions this stage opens on, for this epic.'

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

export function runBridge(input: Omit<AgentConnectInput, 'presence'>): Promise<AgentConnectPass> {
  return runAgentConnect({ ...input, presence: recordingPresence() })
}

export function runInDirectory(artifactsDirectory: string): Promise<AgentConnectPass> {
  return runBridge({ argv: ['--artifacts-dir', artifactsDirectory], environment: {} })
}

export interface SeededEpic {
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
}

export interface EpicSeed {
  readonly slug?: string
  readonly questions: readonly PlanningStageQuestions[]
  readonly job: AgentRequestJob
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
  docType: (typeof PLANNING_DOCUMENT_TYPES)[number],
): PlanningDocumentSnapshot {
  const markdown = `# ${docType}\n\nAgreed before this stage.\n`
  return {
    epicSlug,
    docType,
    title: docType,
    markdown,
    revision: DocumentRevision.fromContent(markdown).toString(),
    status: docType === PRODUCED_DOC_TYPE ? 'missing' : 'approved',
    updatedAt: '2026-12-05T09:00:00.000Z',
  }
}

export async function seedEpicIn(artifactsDirectory: string, seed: EpicSeed): Promise<SeededEpic> {
  const slug = seed.slug ?? EPIC_SLUG
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  await storage.saveEpicRecord(
    {
      epic: {
        slug,
        code: 'EP-1',
        title: 'Agent Connect Check',
        summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
        stage: STAGE_DIRECTORY,
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: '2026-12-05T09:00:00.000Z',
      },
      documents: PLANNING_DOCUMENT_TYPES.map((docType) => documentSnapshot(slug, docType)),
      threads: [],
      agentEdits: [],
      questions: seed.questions,
      agentRequests: [{ job: seed.job, stage: STAGE_DIRECTORY }],
    },
    { kind: 'create-new' },
  )
  return { artifactsDirectory, storage }
}

export async function seedEpic(seed: EpicSeed): Promise<SeededEpic> {
  return seedEpicIn(path.join(makeTempDir('sf-agent-connect-'), 'PRDs'), seed)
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
  return `${ANSWER_FILE_PREFIX}${path.join(artifactsDirectory, epicSlug, ANSWER_FILE_NAME)}`
}

export function writeAnswer(answerPath: string, answer: unknown): void {
  writeFileSync(answerPath, JSON.stringify(answer))
}

export async function questionsReadFrom(seeded: SeededEpic) {
  return readGitPrdQuestionsFiles(path.join(seeded.artifactsDirectory, EPIC_SLUG))
}

export async function workspaceOf(seeded: SeededEpic) {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(seeded.storage)).execute({
    epicSlug: EPIC_SLUG,
  })
}
