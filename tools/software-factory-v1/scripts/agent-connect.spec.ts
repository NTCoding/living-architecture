import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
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
  artifactsDirectoryOf,
  parseAgentConnectOptions,
  runAgentConnect,
  UnreadableAgentConnectOption,
  type AgentConnectPass,
} from './agent-connect'

const EPIC_SLUG = 'agent-connect-check'
const STAGE_DIRECTORY = 'problem-definition'
const PRODUCED_DOC_TYPE = 'problem-definition'
const NOTHING_TO_WAIT_FOR = 'No stage is waiting on the agent.'
const SKILL_LINE = `Agent skill: ${path.join(
  process.cwd(),
  '.agents',
  'skills',
  'connect-to-factory',
  'SKILL.md',
)}`
const ANSWER_FILE_PREFIX = 'Answer file: '
const ANSWER_FILE_NAME = '.agent-answer.json'
const OPENING_QUESTIONS_PROMPT_LINE = 'Write the 4 questions this stage opens on, for this epic.'

const DRAFT_MARKDOWN = [
  '# Problem Definition: Agent Connect Check',
  '',
  '## The problem',
  '',
  'Maintainers wait for a stage, and the agent writes it, and the person reads it back.',
  '',
].join('\n')

const OPENING_ROUND_ANSWER = {
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'The draft names them.' },
    { id: 'q-what', question: 'What goes wrong?', why: 'The draft names it.' },
    { id: 'q-where', question: 'Where does it happen?', why: 'The draft says where.' },
    { id: 'q-why', question: 'Why does it matter?', why: 'The draft says why.' },
  ],
}

const SHORT_ROUND_ANSWER = {
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'The draft names them.' },
    { id: 'q-what', question: 'What goes wrong?', why: 'The draft names it.' },
  ],
}

class AnswerFileNotPrinted extends Error {
  constructor(lines: readonly string[]) {
    super(`The run printed no answer file. It said:\n\n${lines.join('\n')}`)
    this.name = 'AnswerFileNotPrinted'
  }
}

const tempDirectories: string[] = []

interface SeededEpic {
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
}

interface EpicSeed {
  readonly questions: readonly PlanningStageQuestions[]
  readonly job: AgentRequestJob
}

function makeTempDir(prefix: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), prefix))
  tempDirectories.push(directory)
  return directory
}

function documentSnapshot(
  docType: (typeof PLANNING_DOCUMENT_TYPES)[number],
): PlanningDocumentSnapshot {
  const markdown = `# ${docType}\n\nAgreed before this stage.\n`
  return {
    epicSlug: EPIC_SLUG,
    docType,
    title: docType,
    markdown,
    revision: DocumentRevision.fromContent(markdown).toString(),
    status: docType === PRODUCED_DOC_TYPE ? 'missing' : 'approved',
    updatedAt: '2026-12-05T09:00:00.000Z',
  }
}

async function seedEpic(seed: EpicSeed): Promise<SeededEpic> {
  const artifactsDirectory = path.join(makeTempDir('sf-agent-connect-'), 'PRDs')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  await storage.saveEpicRecord(
    {
      epic: {
        slug: EPIC_SLUG,
        code: 'EP-1',
        title: 'Agent Connect Check',
        summary: 'Prove the bridge carries one stage of one epic to the agent and back.',
        stage: STAGE_DIRECTORY,
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: '2026-12-05T09:00:00.000Z',
      },
      documents: PLANNING_DOCUMENT_TYPES.map(documentSnapshot),
      threads: [],
      agentEdits: [],
      questions: seed.questions,
      agentRequests: [{ job: seed.job, stage: STAGE_DIRECTORY }],
    },
    { isNew: true },
  )
  return { artifactsDirectory, storage }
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

function followedUpQuestions(): PlanningStageQuestions {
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

function emptyPlanningDirectory(): string {
  const artifactsDirectory = path.join(makeTempDir('sf-agent-connect-empty-'), 'PRDs')
  mkdirSync(artifactsDirectory, { recursive: true })
  return artifactsDirectory
}

function runBridge(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
): Promise<AgentConnectPass> {
  return runAgentConnect({ argv, environment })
}

function runInDirectory(artifactsDirectory: string): Promise<AgentConnectPass> {
  return runBridge(['--artifacts-dir', artifactsDirectory], {})
}

function answerPathPrintedIn(lines: readonly string[]): string {
  const printed = lines.find((line) => line.startsWith(ANSWER_FILE_PREFIX))
  if (printed === undefined) {
    throw new AnswerFileNotPrinted(lines)
  }
  return printed.slice(ANSWER_FILE_PREFIX.length)
}

function writeAnswer(answerPath: string, answer: unknown): void {
  writeFileSync(answerPath, JSON.stringify(answer))
}

interface RefusedAnswer {
  readonly seeded: SeededEpic
  readonly answerPath: string
  readonly pass: AgentConnectPass
}

async function refusedAnswer(): Promise<RefusedAnswer> {
  const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
  const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
  writeAnswer(answerPath, SHORT_ROUND_ANSWER)
  return { seeded, answerPath, pass: await runInDirectory(seeded.artifactsDirectory) }
}

async function questionsReadFrom(seeded: SeededEpic) {
  return readGitPrdQuestionsFiles(path.join(seeded.artifactsDirectory, EPIC_SLUG))
}

async function workspaceOf(seeded: SeededEpic) {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(seeded.storage)).execute({
    epicSlug: EPIC_SLUG,
  })
}

describe('runAgentConnect', () => {
  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('names the handbook and says no stage waits when the planning directory holds no epic', async () => {
    const pass = await runInDirectory(emptyPlanningDirectory())

    expect(pass).toStrictEqual({ lines: [SKILL_LINE, NOTHING_TO_WAIT_FOR], exitCode: 0 })
  })

  it('prints the prompt of the waiting stage, the handbook and the file the answer goes in', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines).toHaveLength(3)
    expect(pass.lines.at(0)).toBe(SKILL_LINE)
    expect(pass.lines.at(1)).toContain(OPENING_QUESTIONS_PROMPT_LINE)
    expect({ exitCode: pass.exitCode, answerFile: pass.lines.at(2) }).toStrictEqual({
      exitCode: 0,
      answerFile: `${ANSWER_FILE_PREFIX}${path.join(
        seeded.artifactsDirectory,
        EPIC_SLUG,
        ANSWER_FILE_NAME,
      )}`,
    })
  })

  it('writes the answer it was handed into the epic and takes the answer file away', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, OPENING_ROUND_ANSWER)

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass).toStrictEqual({
      lines: [
        `Wrote the answer: asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} its opening round`,
        SKILL_LINE,
        NOTHING_TO_WAIT_FOR,
      ],
      exitCode: 0,
    })
    expect(existsSync(answerPath)).toBe(false)
    expect((await questionsReadFrom(seeded))[0]?.questions).toHaveLength(4)
  })

  it('writes the document of a stage that waits for its draft, with its comment and edit', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, { draft: DRAFT_MARKDOWN })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines.at(0)).toBe(
      `Wrote the answer: drafted ${PRODUCED_DOC_TYPE} of ${EPIC_SLUG} and proposed a wording`,
    )
    expect(existsSync(answerPath)).toBe(false)
    const workspace = await workspaceOf(seeded)
    expect(
      workspace.documents.find((document) => document.docType === PRODUCED_DOC_TYPE),
    ).toMatchObject({ status: 'draft', markdown: DRAFT_MARKDOWN })
    expect({
      threads: workspace.threads.length,
      agentEdits: workspace.agentEdits.length,
      agentRequests: workspace.agentRequests,
    }).toStrictEqual({ threads: 1, agentEdits: 1, agentRequests: [] })
  })

  it('prints what the stage refused and asks for the answer again', async () => {
    const { answerPath, pass } = await refusedAnswer()

    expect(pass.lines).toHaveLength(4)
    expect(pass.lines.at(0)).toBe('A stage opens on 4 questions, and this answer has 2.')
    expect(pass.lines.slice(1, 3)).toStrictEqual([
      SKILL_LINE,
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
    ])
    expect({ exitCode: pass.exitCode, answerFile: pass.lines.at(3) }).toStrictEqual({
      exitCode: 1,
      answerFile: `${ANSWER_FILE_PREFIX}${answerPath}`,
    })
  })

  it('leaves the epic and the answer file as they were when the stage refuses the answer', async () => {
    const { seeded, answerPath } = await refusedAnswer()

    expect(existsSync(answerPath)).toBe(true)
    expect(await questionsReadFrom(seeded)).toStrictEqual([])
    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([
      { job: 'stage-moved', stage: STAGE_DIRECTORY },
    ])
  })

  it('reads the planning directory the environment names when the run names none', async () => {
    const pass = await runBridge([], {
      FACTORY_ARTIFACTS_DIR: emptyPlanningDirectory(),
    })

    expect(pass).toStrictEqual({ lines: [SKILL_LINE, NOTHING_TO_WAIT_FOR], exitCode: 0 })
  })

  it('refuses an answer file that is not JSON and leaves the epic as it was', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeFileSync(answerPath, '{"questions": [')

    await expect(runInDirectory(seeded.artifactsDirectory)).rejects.toThrow(
      /is not JSON, so the stage it answers cannot be written/,
    )
    expect(existsSync(answerPath)).toBe(true)
    expect(await questionsReadFrom(seeded)).toStrictEqual([])
  })
})

describe('artifactsDirectoryOf', () => {
  it('reads the planning directory from --artifacts-dir', () => {
    expect(
      artifactsDirectoryOf({
        argv: ['--artifacts-dir', 'a/planning/directory'],
        environment: { FACTORY_ARTIFACTS_DIR: 'the/environment/directory' },
      }),
    ).toBe(path.resolve('a/planning/directory'))
  })

  it('reads the planning directory from FACTORY_ARTIFACTS_DIR', () => {
    expect(
      artifactsDirectoryOf({
        argv: [],
        environment: { FACTORY_ARTIFACTS_DIR: 'the/environment/directory' },
      }),
    ).toBe(path.resolve('the/environment/directory'))
  })

  it('falls back to the planning artefacts of this repository', () => {
    expect(artifactsDirectoryOf({ argv: [], environment: { FACTORY_ARTIFACTS_DIR: '  ' } })).toBe(
      path.join(process.cwd(), 'tools', 'software-factory-v1', 'artifacts', 'planning', 'PRDs'),
    )
  })
})

describe('parseAgentConnectOptions', () => {
  it('reads the planning directory the run names', () => {
    expect(
      parseAgentConnectOptions({
        argv: ['--artifacts-dir', 'a/planning/directory'],
        environment: {},
      }),
    ).toStrictEqual({ artifactsDirectory: path.resolve('a/planning/directory') })
  })

  it('refuses the option of the loop the bridge no longer runs', () => {
    expect(() => parseAgentConnectOptions({ argv: ['--once'], environment: {} })).toThrow(
      UnreadableAgentConnectOption,
    )
  })

  it('refuses an option that is no option of the bridge', () => {
    expect(() =>
      parseAgentConnectOptions({ argv: ['prompt', EPIC_SLUG], environment: {} }),
    ).toThrow(UnreadableAgentConnectOption)
  })

  it('refuses an artifacts directory flag with no value', () => {
    expect(() => parseAgentConnectOptions({ argv: ['--artifacts-dir'], environment: {} })).toThrow(
      UnreadableAgentConnectOption,
    )
  })
})
