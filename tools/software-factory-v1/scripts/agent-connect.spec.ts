import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
import { StageQuestionCliFailed } from './ai-cli-stage-question-answering'
import {
  agentConnectCliOf,
  artifactsDirectoryOf,
  parseAgentConnectOptions,
  runAgentConnect,
  UnreadableAgentConnectArgs,
  UnreadableAgentConnectOption,
  type AgentConnectPass,
} from './agent-connect'

const EPIC_SLUG = 'agent-connect-check'
const STAGE_DIRECTORY = 'problem-definition'
const PRODUCED_DOC_TYPE = 'problem-definition'
const NOTHING_TO_WAIT_FOR = 'No stage is waiting on the agent.'

const DRAFT_MARKDOWN = [
  '# Problem Definition: Agent Connect Check',
  '',
  '## The problem',
  '',
  'Maintainers wait for a stage, and the agent writes it, and the person reads it back.',
  '',
].join('\n')

const OPENING_ROUND_ANSWER = JSON.stringify({
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'The draft names them.' },
    { id: 'q-what', question: 'What goes wrong?', why: 'The draft names it.' },
    { id: 'q-where', question: 'Where does it happen?', why: 'The draft says where.' },
    { id: 'q-why', question: 'Why does it matter?', why: 'The draft says why.' },
  ],
})

const FOLLOW_UP_ROUND_ANSWER = JSON.stringify({
  questions: [
    { id: 'q-signs-off', question: 'Who signs off?', why: 'The draft names them.' },
    { id: 'q-noticed', question: 'When did you notice it?', why: 'The draft opens there.' },
  ],
})

const SHORT_ROUND_ANSWER = JSON.stringify({
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'The draft names them.' },
    { id: 'q-what', question: 'What goes wrong?', why: 'The draft names it.' },
  ],
})

class BridgeStoppedAfterOnePass extends Error {
  constructor() {
    super('The test stopped the bridge after its first pass.')
    this.name = 'BridgeStoppedAfterOnePass'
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

interface Assistant {
  readonly executable: string
  readonly promptHandedToIt: () => string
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

function assistantAnswering(answer: string): Assistant {
  const directory = makeTempDir('sf-agent-connect-cli-')
  const executable = path.join(directory, 'agent-cli')
  const promptFilePath = path.join(directory, 'prompt.txt')
  writeFileSync(
    executable,
    `#!/usr/bin/env node
const fs = await import('node:fs')
let stdin = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  stdin += chunk
})
process.stdin.on('end', () => {
  fs.writeFileSync(${JSON.stringify(promptFilePath)}, stdin)
  process.stdout.write(${JSON.stringify(answer)})
})
`,
  )
  chmodSync(executable, 0o755)
  return {
    executable,
    promptHandedToIt: () => readFileSync(promptFilePath, 'utf8'),
  }
}

function emptyPlanningDirectory(): string {
  const artifactsDirectory = path.join(makeTempDir('sf-agent-connect-empty-'), 'PRDs')
  mkdirSync(artifactsDirectory, { recursive: true })
  return artifactsDirectory
}

function recordingReport(lines: string[]): (line: string) => void {
  return (line) => lines.push(line)
}

function neverPause(): Promise<void> {
  throw new BridgeStoppedAfterOnePass()
}

async function runOnce(
  artifactsDirectory: string,
  environment: Readonly<Record<string, string | undefined>>,
): Promise<{ readonly pass: AgentConnectPass; readonly lines: readonly string[] }> {
  const lines: string[] = []
  const pass = await runAgentConnect({
    argv: ['--once', '--artifacts-dir', artifactsDirectory],
    environment,
    pauseBetweenPasses: neverPause,
    report: recordingReport(lines),
  })
  return { pass, lines }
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

  it('asks the agent CLI for the round a stage opens on and writes that round down', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const assistant = assistantAnswering(OPENING_ROUND_ANSWER)

    const { pass, lines } = await runOnce(seeded.artifactsDirectory, {
      AGENT_CONNECT_CLI: assistant.executable,
    })

    expect(pass).toStrictEqual({
      lines: [`asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} its opening round`],
      exitCode: 0,
    })
    expect(lines).toStrictEqual(pass.lines)
    expect(assistant.promptHandedToIt()).toContain(
      'Write the 4 questions this stage opens on, for this epic.',
    )
    expect((await questionsReadFrom(seeded))[0]?.questions).toHaveLength(4)
  })

  it('asks the agent CLI for the follow-up round a stage waits for', async () => {
    const seeded = await seedEpic({ questions: [openedQuestions()], job: 'stage-moved' })
    const assistant = assistantAnswering(FOLLOW_UP_ROUND_ANSWER)

    const { pass, lines } = await runOnce(seeded.artifactsDirectory, {
      AGENT_CONNECT_CLI: assistant.executable,
    })

    expect(pass.exitCode).toBe(0)
    expect(lines).toStrictEqual([`asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} a second round`])
    expect(assistant.promptHandedToIt()).toContain('Write the 2 questions you still need answered')
    expect((await questionsReadFrom(seeded))[0]?.questions).toHaveLength(6)
  })

  it('writes the document of a stage that waits for its draft, with its comment and edit', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
    const assistant = assistantAnswering(JSON.stringify({ draft: DRAFT_MARKDOWN }))

    const { pass, lines } = await runOnce(seeded.artifactsDirectory, {
      AGENT_CONNECT_CLI: assistant.executable,
    })

    expect(pass).toStrictEqual({
      lines: [`drafted ${PRODUCED_DOC_TYPE} of ${EPIC_SLUG} and proposed a wording`],
      exitCode: 0,
    })
    expect(lines).toStrictEqual(pass.lines)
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

  it('says so when no stage waits on the agent', async () => {
    const assistant = assistantAnswering(OPENING_ROUND_ANSWER)

    const { pass, lines } = await runOnce(emptyPlanningDirectory(), {
      AGENT_CONNECT_CLI: assistant.executable,
    })

    expect(pass).toStrictEqual({ lines: [NOTHING_TO_WAIT_FOR], exitCode: 0 })
    expect(lines).toStrictEqual([NOTHING_TO_WAIT_FOR])
  })

  it('says what the stage refused and leaves everything as it was', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const assistant = assistantAnswering(SHORT_ROUND_ANSWER)

    const { pass, lines } = await runOnce(seeded.artifactsDirectory, {
      AGENT_CONNECT_CLI: assistant.executable,
    })

    expect(pass).toStrictEqual({
      lines: ['A stage opens on 4 questions, and this answer has 2.'],
      exitCode: 1,
    })
    expect(lines).toStrictEqual(pass.lines)
    expect(await questionsReadFrom(seeded)).toStrictEqual([])
    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([
      { job: 'stage-moved', stage: STAGE_DIRECTORY },
    ])
  })

  it('fails when the agent CLI arguments are not a JSON array of strings', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    await expect(
      runOnce(seeded.artifactsDirectory, { AGENT_CONNECT_ARGS: '{"--print":true}' }),
    ).rejects.toThrow(UnreadableAgentConnectArgs)
  })

  it('fails when the agent CLI arguments are not JSON at all', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    await expect(
      runOnce(seeded.artifactsDirectory, { AGENT_CONNECT_ARGS: '--print --mode text' }),
    ).rejects.toThrow(UnreadableAgentConnectArgs)
  })

  it('fails when the agent CLI is not on this machine', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    await expect(
      runOnce(seeded.artifactsDirectory, { AGENT_CONNECT_CLI: 'no-such-agent-cli-at-all' }),
    ).rejects.toThrow(StageQuestionCliFailed)
  })

  it('says its first pass out loud, then waits, and holds its tongue while nothing changes', async () => {
    const lines: string[] = []
    const pauses = { count: 0 }
    const pauseBetweenPasses = async (): Promise<void> => {
      pauses.count += 1
      if (pauses.count === 2) {
        throw new BridgeStoppedAfterOnePass()
      }
    }

    await expect(
      runAgentConnect({
        argv: ['--artifacts-dir', emptyPlanningDirectory()],
        environment: {},
        pauseBetweenPasses,
        report: recordingReport(lines),
      }),
    ).rejects.toThrow(BridgeStoppedAfterOnePass)
    expect({ pauses: pauses.count, lines }).toStrictEqual({
      pauses: 2,
      lines: [NOTHING_TO_WAIT_FOR],
    })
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

describe('agentConnectCliOf', () => {
  it('asks pi, with the arguments pi is asked with, when the run names no agent', () => {
    expect(agentConnectCliOf({})).toStrictEqual({
      command: 'pi',
      args: [
        '--print',
        '--mode',
        'text',
        '--model',
        'opencode-go/deepseek-v4.1-flash',
        '--thinking',
        'high',
        '--no-tools',
      ],
      timeoutSeconds: 180,
    })
  })

  it('asks the agent CLI the run names, with the arguments the run names', () => {
    expect(
      agentConnectCliOf({
        AGENT_CONNECT_CLI: 'claude',
        AGENT_CONNECT_ARGS: '["--print"]',
      }),
    ).toStrictEqual({ command: 'claude', args: ['--print'], timeoutSeconds: 180 })
  })
})

describe('parseAgentConnectOptions', () => {
  it('reads --once as the run that stops after its first pass, and no flag as the run that keeps going', () => {
    expect({
      keepsGoing: parseAgentConnectOptions({ argv: [], environment: {} }).once,
      stopsAfterOnePass: parseAgentConnectOptions({ argv: ['--once'], environment: {} }).once,
    }).toStrictEqual({ keepsGoing: false, stopsAfterOnePass: true })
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
