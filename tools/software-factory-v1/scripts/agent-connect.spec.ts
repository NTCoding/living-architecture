import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  agentConnectPassOf,
  agentPresenceBeaconIn,
  artifactsDirectoryOf,
  isRefusal,
  parseAgentConnectOptions,
  presenceFilePathIn,
  runAgentConnect,
  UnreadableAgentConnectOption,
  waitOfInterval,
  type AgentConnectPass,
  type AgentConnectWait,
} from './agent-connect'
import { UnreadableAgentAnswer } from './agent-answer'
import { StageDraftIsTheAnswers } from './stage-draft-acceptance'
import {
  DRAFT_MARKDOWN,
  EPIC_SLUG,
  OPENING_QUESTIONS_PROMPT_LINE,
  OPENING_ROUND_ANSWER,
  PRODUCED_DOC_TYPE,
  SHORT_ROUND_ANSWER,
  STAGE_DIRECTORY,
  WAITING_EPIC_SEED,
  WAITING_EPIC_SLUG,
  answerFileLineOf,
  answerPathPrintedIn,
  emptyPlanningDirectory,
  followedUpQuestions,
  makeTempDir,
  questionsReadFrom,
  recordingPresence,
  removeTempDirectories,
  runBridge,
  runInDirectory,
  seedEpic,
  seedEpicIn,
  waitThatEndsTheRun,
  workspaceOf,
  writeAnswer,
  writeDocument,
  type EpicSeed,
  type SeededEpic,
} from './agent-connect-fixtures'

const REFUSAL_LINE = 'A stage opens on 4 questions, and this answer has 2.'
const MISSING_DIRECTORY_PREFIX = 'sf-agent-connect-missing-'

class UnplannedFailure extends Error {
  constructor() {
    super('December 5th came twice, and nothing was written for either of them.')
    this.name = 'UnplannedFailure'
  }
}

interface CountingWait extends AgentConnectWait {
  readonly looks: () => number
}

function waitThatSeedsAfter(
  artifactsDirectory: string,
  seed: EpicSeed,
  looksBeforeSeed: number,
): CountingWait {
  const state = { looks: 0 }
  return {
    looks: () => state.looks,
    untilNextLook: async () => {
      state.looks += 1
      if (state.looks === looksBeforeSeed) {
        await seedEpicIn(artifactsDirectory, seed)
      }
    },
  }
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

const PRESENCE_SEEN_AT = Date.parse('2026-12-05T23:14:07.000Z')

function presenceRecordIn(presenceFilePath: string): unknown {
  return JSON.parse(readFileSync(presenceFilePath, 'utf8'))
}

describe('presenceFilePathIn', () => {
  it('keeps the record beside the telemetry database, out of the planning directory', () => {
    expect(presenceFilePathIn('/working')).toBe('/working/.factory/agent-presence.json')
  })
})

describe('agentPresenceBeaconIn', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('records the moment the bridge looked', () => {
    const presenceFilePath = presenceFilePathIn(makeTempDir('sf-agent-presence-'))

    agentPresenceBeaconIn(presenceFilePath, { nowMs: () => PRESENCE_SEEN_AT }).recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })

  it('writes the record at most once every five seconds', () => {
    const presenceFilePath = presenceFilePathIn(makeTempDir('sf-agent-presence-'))
    const now = { ms: PRESENCE_SEEN_AT }
    const beacon = agentPresenceBeaconIn(presenceFilePath, { nowMs: () => now.ms })

    beacon.recordSeen()
    now.ms += 1000
    beacon.recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })

    now.ms += 4000
    beacon.recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:12.000Z',
    })
  })
})

describe('runAgentConnect', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('waits in silence until a stage appears, then prints the prompt of that stage', async () => {
    const artifactsDirectory = emptyPlanningDirectory()
    const wait = waitThatSeedsAfter(artifactsDirectory, WAITING_EPIC_SEED, 2)

    const pass = await runBridge({
      argv: ['--artifacts-dir', artifactsDirectory],
      environment: {},
      wait,
    })

    expect(wait.looks()).toBe(2)
    expect(pass.lines).toStrictEqual([
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
      answerFileLineOf(artifactsDirectory, WAITING_EPIC_SLUG),
    ])
    expect(pass.exitCode).toBe(0)
  })

  it('records the agent as seen on each look at the planning directory', async () => {
    const artifactsDirectory = emptyPlanningDirectory()
    const presence = recordingPresence()
    const wait = waitThatSeedsAfter(artifactsDirectory, WAITING_EPIC_SEED, 2)

    await runAgentConnect({
      argv: ['--artifacts-dir', artifactsDirectory],
      environment: {},
      wait,
      presence,
    })

    expect(presence.looks()).toBe(wait.looks() + 1)
  })

  it('finds the stage that appears while it waits a real interval', async () => {
    const artifactsDirectory = emptyPlanningDirectory()
    setTimeout(() => {
      void seedEpicIn(artifactsDirectory, WAITING_EPIC_SEED)
    }, 0)

    const pass = await runBridge({
      argv: ['--artifacts-dir', artifactsDirectory],
      environment: {},
      wait: waitOfInterval(5),
    })

    expect(pass.lines).toStrictEqual([
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
      answerFileLineOf(artifactsDirectory, WAITING_EPIC_SLUG),
    ])
    expect(pass.exitCode).toBe(0)
  })

  it('prints waiting stage prompt alongside answer file path', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines).toStrictEqual([
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
      answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG),
    ])
    expect(pass.exitCode).toBe(0)
  })

  it('writes submitted answer into epic before printing next waiting stage prompt', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, OPENING_ROUND_ANSWER)
    await seedEpicIn(seeded.artifactsDirectory, WAITING_EPIC_SEED)

    const pass = await runBridge({
      argv: ['--artifacts-dir', seeded.artifactsDirectory],
      environment: {},
      wait: waitThatEndsTheRun(),
    })

    expect(pass.lines).toStrictEqual([
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
      answerFileLineOf(seeded.artifactsDirectory, WAITING_EPIC_SLUG),
    ])
    expect(existsSync(answerPath)).toBe(false)
    expect((await questionsReadFrom(seeded))[0]?.questions).toHaveLength(4)
  })

  it('ends the run with nothing to say once the answer it wrote leaves nothing to answer', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, OPENING_ROUND_ANSWER)

    const pass = await runBridge({
      argv: ['--artifacts-dir', seeded.artifactsDirectory],
      environment: {},
      wait: waitThatEndsTheRun(),
    })

    expect(pass).toStrictEqual({ lines: [], exitCode: 0 })
    expect(existsSync(answerPath)).toBe(false)
    expect((await questionsReadFrom(seeded))[0]?.questions).toHaveLength(4)
  })

  it('writes the document of a stage that waits for its draft as the agent wrote it', async () => {
    const seeded = await seedEpic({ questions: [followedUpQuestions()], job: 'answers-sent' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeDocument(answerPath, DRAFT_MARKDOWN)
    await seedEpicIn(seeded.artifactsDirectory, WAITING_EPIC_SEED)

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines.at(1)).toBe(answerFileLineOf(seeded.artifactsDirectory, WAITING_EPIC_SLUG))
    expect(existsSync(answerPath)).toBe(false)
    const workspace = await workspaceOf(seeded)
    expect(
      workspace.documents.find((document) => document.docType === PRODUCED_DOC_TYPE),
    ).toMatchObject({ status: 'draft', markdown: DRAFT_MARKDOWN })
    expect({
      threads: workspace.threads.length,
      agentEdits: workspace.agentEdits.length,
      agentRequests: workspace.agentRequests,
    }).toStrictEqual({ threads: 0, agentEdits: 0, agentRequests: [] })
  })

  it('asks a stage that opens on its questions to answer in the JSON file', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines.at(-1)).toBe(answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG))
    expect(pass.lines.at(-1)?.endsWith('.agent-answer.json')).toBe(true)
  })

  it('prints refusal line alone exiting with code 1 instead of prompting next stage', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeAnswer(answerPath, SHORT_ROUND_ANSWER)
    await seedEpicIn(seeded.artifactsDirectory, WAITING_EPIC_SEED)

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass).toStrictEqual({ lines: [REFUSAL_LINE], exitCode: 1 })
  })

  it('leaves epic questions with answer file untouched after stage refusal', async () => {
    const { seeded, answerPath } = await refusedAnswer()

    expect(existsSync(answerPath)).toBe(true)
    expect(await questionsReadFrom(seeded)).toStrictEqual([])
    expect((await workspaceOf(seeded)).agentRequests).toStrictEqual([
      { job: 'stage-moved', stage: STAGE_DIRECTORY },
    ])
  })

  it('reports missing planning directory exiting with code 1 instead of waiting', async () => {
    const missingDirectory = path.join(makeTempDir(MISSING_DIRECTORY_PREFIX), 'PRDs')

    const pass = await runBridge({
      argv: ['--artifacts-dir', missingDirectory],
      environment: {},
      wait: waitThatEndsTheRun(),
    })

    expect(pass).toStrictEqual({
      lines: [`The planning directory ${missingDirectory} is not there.`],
      exitCode: 1,
    })
  })

  it('looks in the planning directory the environment names when the run names none', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    const pass = await runBridge({
      argv: [],
      environment: { FACTORY_ARTIFACTS_DIR: seeded.artifactsDirectory },
    })

    expect(pass.lines).toStrictEqual([
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
      answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG),
    ])
  })

  it('rejects non-JSON answer file leaving epic untouched', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeFileSync(answerPath, '{"questions": [')

    await expect(runInDirectory(seeded.artifactsDirectory)).rejects.toThrow(
      /is not JSON, so nothing it answers can be written/,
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

describe('isRefusal', () => {
  it('names an option the bridge does not take as a refusal the person can act on', () => {
    expect(
      isRefusal(new UnreadableAgentConnectOption('"--once" is no option of the bridge.')),
    ).toBe(true)
  })

  it('names an answer file that is not JSON as a refusal the person can act on', () => {
    expect(isRefusal(new UnreadableAgentAnswer('/planning/an-epic/.agent-answer.json'))).toBe(true)
  })

  it('names a draft the stage refused as a refusal the person can act on', () => {
    expect(
      isRefusal(new StageDraftIsTheAnswers(STAGE_DIRECTORY, 'the answers, one per heading')),
    ).toBe(true)
  })

  it('leaves an error nobody expected to its stack', () => {
    expect(isRefusal(new UnplannedFailure())).toBe(false)
  })
})

describe('agentConnectPassOf', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('hands back a refused option as the sentence the agent reads beside a prompt', async () => {
    const pass = await agentConnectPassOf({
      argv: ['--bogus'],
      environment: {},
      presence: recordingPresence(),
    })

    expect(pass).toStrictEqual({
      lines: [
        'The agent bridge takes "--artifacts-dir <path>", and this is not: "--bogus" is no option of the bridge.',
      ],
      exitCode: 1,
    })
  })

  it('hands back an answer file that is not JSON as the sentence the agent reads beside a prompt', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
    const answerPath = answerPathPrintedIn((await runInDirectory(seeded.artifactsDirectory)).lines)
    writeFileSync(answerPath, '{"questions": [')

    const pass = await agentConnectPassOf({
      argv: ['--artifacts-dir', seeded.artifactsDirectory],
      environment: {},
      presence: recordingPresence(),
    })

    expect(pass).toStrictEqual({
      lines: [`The answer in ${answerPath} is not JSON, so nothing it answers can be written.`],
      exitCode: 1,
    })
  })

  it('throws the failure nobody expected rather than printing it as a refusal', async () => {
    const notADirectory = path.join(makeTempDir('sf-agent-not-a-directory-'), 'PRDs')
    writeFileSync(notADirectory, '')

    await expect(
      agentConnectPassOf({
        argv: ['--artifacts-dir', notADirectory],
        environment: {},
        presence: recordingPresence(),
      }),
    ).rejects.toThrow(/ENOTDIR|not a directory/u)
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
