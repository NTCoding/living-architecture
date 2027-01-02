import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  runAgentConnect,
  waitOfInterval,
  type AgentConnectPass,
  type AgentConnectWait,
} from './agent-connect'
import { UnreadableAgentAnswer } from './agent-answer'
import {
  EPIC_SLUG,
  OPENING_QUESTIONS_PROMPT_LINE,
  OPENING_ROUND_ANSWER,
  SHORT_ROUND_ANSWER,
  STAGE_DIRECTORY,
  WAITING_EPIC_SEED,
  WAITING_EPIC_SLUG,
  answerFileLineOf,
  answerPathPrintedIn,
  emptyPlanningDirectory,
  makeTempDir,
  questionsReadFrom,
  printedPrompts,
  recordingPresence,
  removeTempDirectories,
  runBridge,
  runInDirectory,
  seedEpic,
  seedEpicIn,
  waitThatEndsTheRun,
  workspaceOf,
  writeAnswer,
  type EpicSeed,
  type SeededEpic,
} from './agent-connect-fixtures'

const REFUSAL_LINE = 'A stage opens on 4 questions, and this answer has 2.'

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

interface WaitingStage {
  readonly seeded: SeededEpic
  readonly answerPath: string
}

async function stageThatWaitsForItsQuestions(): Promise<WaitingStage> {
  const seeded = await seedEpic({ questions: [], job: 'stage-moved' })
  const { lines } = await runInDirectory(seeded.artifactsDirectory)
  return { seeded, answerPath: answerPathPrintedIn(lines) }
}

async function stageWithAnAnswerFile(answer: unknown): Promise<WaitingStage> {
  const waiting = await stageThatWaitsForItsQuestions()
  writeAnswer(waiting.answerPath, answer)
  return waiting
}

async function stageWithAnAnswerFileThatIsNotJson(): Promise<WaitingStage> {
  const waiting = await stageThatWaitsForItsQuestions()
  writeFileSync(waiting.answerPath, '{"questions": [')
  return waiting
}

function runOnce({ seeded }: WaitingStage): Promise<AgentConnectPass> {
  return runBridge({
    argv: ['--artifacts-dir', seeded.artifactsDirectory],
    environment: {},
    wait: waitThatEndsTheRun(),
  })
}

describe('runAgentConnect', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('looks at the planning directory until a stage waits for the agent', async () => {
    const artifactsDirectory = emptyPlanningDirectory()
    const wait = waitThatSeedsAfter(artifactsDirectory, WAITING_EPIC_SEED, 2)

    await runBridge({ argv: ['--artifacts-dir', artifactsDirectory], environment: {}, wait })

    expect(wait.looks()).toBe(2)
  })

  it('prints the prompt of a stage that appears while it waits', async () => {
    const artifactsDirectory = emptyPlanningDirectory()

    const pass = await runBridge({
      argv: ['--artifacts-dir', artifactsDirectory],
      environment: {},
      wait: waitThatSeedsAfter(artifactsDirectory, WAITING_EPIC_SEED, 2),
    })

    expect(pass).toStrictEqual({
      lines: [
        expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
        answerFileLineOf(artifactsDirectory, WAITING_EPIC_SLUG),
      ],
      exitCode: 0,
    })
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
      prompts: printedPrompts,
    })

    expect(presence.looks()).toBe(wait.looks() + 1)
  })

  it('prints the prompt of a stage that appears while it waits a real interval', async () => {
    const artifactsDirectory = emptyPlanningDirectory()
    setTimeout(() => {
      void seedEpicIn(artifactsDirectory, WAITING_EPIC_SEED)
    }, 0)

    const pass = await runBridge({
      argv: ['--artifacts-dir', artifactsDirectory],
      environment: {},
      wait: waitOfInterval(5),
    })

    expect(pass).toStrictEqual({
      lines: [
        expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
        answerFileLineOf(artifactsDirectory, WAITING_EPIC_SLUG),
      ],
      exitCode: 0,
    })
  })

  it('prints the answer file path under the prompt of the waiting stage', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass).toStrictEqual({
      lines: [
        expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
        answerFileLineOf(seeded.artifactsDirectory, EPIC_SLUG),
      ],
      exitCode: 0,
    })
  })

  it('asks for the opening questions of a stage in a JSON file', async () => {
    const seeded = await seedEpic({ questions: [], job: 'stage-moved' })

    const pass = await runInDirectory(seeded.artifactsDirectory)

    expect(pass.lines.at(-1)).toMatch(/\.agent-answer\.json$/)
  })

  it('writes the four questions of the answer file to the epic', async () => {
    const waiting = await stageWithAnAnswerFile(OPENING_ROUND_ANSWER)

    await runOnce(waiting)

    expect((await questionsReadFrom(waiting.seeded))[0]?.questions).toHaveLength(4)
  })

  it('removes the answer file after it wrote the answer to the epic', async () => {
    const waiting = await stageWithAnAnswerFile(OPENING_ROUND_ANSWER)

    await runOnce(waiting)

    expect(existsSync(waiting.answerPath)).toBe(false)
  })

  it('prints the prompt of the next waiting stage after it wrote the answer', async () => {
    const waiting = await stageWithAnAnswerFile(OPENING_ROUND_ANSWER)
    await seedEpicIn(waiting.seeded.artifactsDirectory, WAITING_EPIC_SEED)

    const pass = await runOnce(waiting)

    expect(pass.lines).toStrictEqual([
      expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
      answerFileLineOf(waiting.seeded.artifactsDirectory, WAITING_EPIC_SLUG),
    ])
  })

  it('prints nothing when no stage waits after it wrote the answer', async () => {
    const waiting = await stageWithAnAnswerFile(OPENING_ROUND_ANSWER)

    expect(await runOnce(waiting)).toStrictEqual({ lines: [], exitCode: 0 })
  })

  it('prints the refusal and then the prompt again when it refuses an answer', async () => {
    const waiting = await stageWithAnAnswerFile(SHORT_ROUND_ANSWER)
    await seedEpicIn(waiting.seeded.artifactsDirectory, WAITING_EPIC_SEED)

    expect(await runOnce(waiting)).toStrictEqual({
      lines: [
        REFUSAL_LINE,
        expect.stringContaining(OPENING_QUESTIONS_PROMPT_LINE),
        answerFileLineOf(waiting.seeded.artifactsDirectory, EPIC_SLUG),
      ],
      exitCode: 1,
    })
  })

  it('keeps the answer file that it refused', async () => {
    const waiting = await stageWithAnAnswerFile(SHORT_ROUND_ANSWER)

    await runOnce(waiting)

    expect(existsSync(waiting.answerPath)).toBe(true)
  })

  it('writes no questions from an answer that it refused', async () => {
    const waiting = await stageWithAnAnswerFile(SHORT_ROUND_ANSWER)

    await runOnce(waiting)

    expect(await questionsReadFrom(waiting.seeded)).toStrictEqual([])
  })

  it('keeps the request of a stage whose answer it refused', async () => {
    const waiting = await stageWithAnAnswerFile(SHORT_ROUND_ANSWER)

    await runOnce(waiting)

    expect((await workspaceOf(waiting.seeded)).agentRequests).toStrictEqual([
      { job: 'stage-moved', stage: STAGE_DIRECTORY },
    ])
  })

  it('exits 1 when the planning directory does not exist', async () => {
    const missingDirectory = path.join(makeTempDir('sf-agent-connect-missing-'), 'PRDs')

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

  it('reads the planning directory of FACTORY_ARTIFACTS_DIR when it is given no flag', async () => {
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

  it('prints the prompt again for an answer file that is not JSON', async () => {
    const waiting = await stageWithAnAnswerFileThatIsNotJson()

    const pass = await runOnce(waiting)

    expect(pass.exitCode).toBe(1)
    expect(pass.lines[0]).toBe(new UnreadableAgentAnswer(waiting.answerPath).message)
    expect(pass.lines[1]).toContain(OPENING_QUESTIONS_PROMPT_LINE)
  })

  it('keeps an answer file that is not JSON', async () => {
    const waiting = await stageWithAnAnswerFileThatIsNotJson()

    await runOnce(waiting)

    expect(existsSync(waiting.answerPath)).toBe(true)
  })

  it('writes no questions from an answer file that is not JSON', async () => {
    const waiting = await stageWithAnAnswerFileThatIsNotJson()

    await runOnce(waiting)

    expect(await questionsReadFrom(waiting.seeded)).toStrictEqual([])
  })
})
