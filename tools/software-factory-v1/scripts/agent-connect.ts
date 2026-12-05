import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  EpicRepository,
  RecordAgentEdit,
  ReplyToCommentThread,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { answerPathOf, promptLinesOf, worksIn, type AgentWork } from './agent-work'
import {
  isCommentReplyRefusal,
  writeCommentReplies,
  type CommentWorkPending,
  type CommentWorkPorts,
} from './comment-work'
import {
  modelStageWriting,
  StageFollowUpCountNotTwo,
  StageQuestionCountNotFour,
  UnreadableStageQuestionAnswer,
  type StageQuestionAnswering,
} from './model-stage-writing'
import {
  repositoryPathsUnder,
  StageAcceptanceLineIsFirstPerson,
  StageDeliveryPlanIsTheAnswers,
  StageDraftCitesMissingPath,
  StageDraftIsTheAnswers,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
} from './stage-draft-acceptance'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import { writeStageMove, type StageWorkPending, type StageWorkPorts } from './stage-work'

const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const ARTIFACTS_DIRECTORY_VARIABLE = 'FACTORY_ARTIFACTS_DIR'
const DEFAULT_ARTIFACTS_DIRECTORY: readonly string[] = [
  'tools',
  'software-factory-v1',
  'artifacts',
  'planning',
  'PRDs',
]
const CHECK_INTERVAL_MS = 1000
const AGENT_PRESENCE_DIRECTORY = '.factory'
const AGENT_PRESENCE_FILE_NAME = 'agent-presence.json'
const PRESENCE_WRITE_INTERVAL_MS = 5000
const VALUE_FLAGS: readonly string[] = [ARTIFACTS_DIRECTORY_FLAG]

const STAGE_ANSWER_REFUSALS = [
  StageAcceptanceLineIsFirstPerson,
  StageDeliveryPlanIsTheAnswers,
  StageDraftCitesMissingPath,
  StageDraftIsTheAnswers,
  StageFollowUpCountNotTwo,
  StageQuestionCountNotFour,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
  UnreadableStageQuestionAnswer,
]

/** @riviere-role cli-error */
export class UnreadableAgentConnectOption extends Error {
  constructor(detail: string) {
    super(`The agent bridge takes "${ARTIFACTS_DIRECTORY_FLAG} <path>", and this is not: ${detail}`)
    this.name = 'UnreadableAgentConnectOption'
  }
}

/**
 * The answer file is the whole of what the agent hands back, so nothing can be read from it unless it
 * is the JSON the prompt asked for. A file that is not JSON is refused whole, rather than guessed at.
 * @riviere-role cli-error
 */
export class UnreadableAgentAnswer extends Error {
  constructor(answerPath: string) {
    super(`The answer in ${answerPath} is not JSON, so nothing it answers can be written.`)
    this.name = 'UnreadableAgentAnswer'
  }
}

const REFUSALS = [UnreadableAgentConnectOption, UnreadableAgentAnswer, ...STAGE_ANSWER_REFUSALS]

/**
 * A refusal the bridge models is a sentence the person can act on, so it is printed alone and reads as
 * an answer rather than as a crash. Anything else is a failure nobody expected, and its stack is the
 * whole of what can be said about it.
 * @riviere-role main
 */
export function isRefusal(error: unknown): error is Error {
  return REFUSALS.some((refusal) => error instanceof refusal)
}

/** @riviere-role main */
export interface AgentConnectOptions {
  readonly artifactsDirectory: string
}

/** @riviere-role main */
export interface AgentConnectPass {
  readonly lines: readonly string[]
  readonly exitCode: number
}

/**
 * How the bridge passes the time between two looks at the planning directory. The run waits a second,
 * and a spec hands in its own so no test sleeps for a second.
 * @riviere-role main
 */
export interface AgentConnectWait {
  readonly untilNextLook: () => Promise<void>
}

/** @riviere-role main */
export function waitOfInterval(pauseMs: number): AgentConnectWait {
  return {
    untilNextLook: () =>
      new Promise<void>((done) => {
        setTimeout(done, pauseMs)
      }),
  }
}

/**
 * The clock the presence record is written by, so a spec can say when the bridge last looked instead
 * of waiting five seconds for it.
 * @riviere-role main
 */
export interface AgentPresenceClock {
  readonly nowMs: () => number
}

/**
 * How the bridge tells the page it is attached. The bridge runs exactly while it waits for work, and
 * it ends when it prints a prompt, so the page reads the last moment it looked and never a statement
 * that an agent is still there.
 * @riviere-role main
 */
export interface AgentPresenceBeacon {
  readonly recordSeen: () => void
}

/** @riviere-role main */
export interface AgentConnectInput {
  readonly argv: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
  readonly presence: AgentPresenceBeacon
  readonly wait?: AgentConnectWait
}

/**
 * Where the bridge keeps the record of its last look: beside the telemetry database, under the
 * working directory the run was started in. It never goes in the planning directory, because a file
 * written there every second wakes the watcher and refetches every board once a second.
 * @riviere-role main
 */
export function presenceFilePathIn(workingDirectory: string): string {
  return path.join(workingDirectory, AGENT_PRESENCE_DIRECTORY, AGENT_PRESENCE_FILE_NAME)
}

/**
 * The record of a look, written at most once every five seconds however often the bridge looks, so
 * the watcher that watches the working directory is not woken for nothing.
 * @riviere-role main
 */
export function agentPresenceBeaconIn(
  presenceFilePath: string,
  clock: AgentPresenceClock,
): AgentPresenceBeacon {
  const writtenAt = { ms: Number.NEGATIVE_INFINITY }
  return {
    recordSeen: () => {
      const nowMs = clock.nowMs()
      if (nowMs - writtenAt.ms < PRESENCE_WRITE_INTERVAL_MS) {
        return
      }
      writtenAt.ms = nowMs
      mkdirSync(path.dirname(presenceFilePath), { recursive: true })
      writeFileSync(presenceFilePath, JSON.stringify({ lastSeenAt: new Date(nowMs).toISOString() }))
    },
  }
}

/**
 * The work the epic holds the answer file for, and the file itself: either the stage whose move waits
 * on the agent, or the comment round the person asked for.
 */
interface StageAnswerAwaiting {
  readonly kind: 'stage'
  readonly pending: StageWorkPending
  readonly answerPath: string
}

interface CommentAnswerAwaiting {
  readonly kind: 'comment'
  readonly pending: CommentWorkPending
  readonly answerPath: string
}

type AwaitingAnswer = StageAnswerAwaiting | CommentAnswerAwaiting

function reportedValueOf(argv: readonly string[], flag: string): string | undefined {
  const index = argv.findIndex((argument) => argument === flag)
  if (index === -1) {
    return undefined
  }
  const value = argv[index + 1]
  if (value === undefined || VALUE_FLAGS.some((known) => known === value)) {
    throw new UnreadableAgentConnectOption(`${flag} needs a value.`)
  }
  return value
}

/**
 * The planning directory the bridge reads: the one the person named, else the one the environment
 * names, else the factory's own planning artefacts, so a bridge started in this repository needs no
 * flag at all.
 * @riviere-role main
 */
export function artifactsDirectoryOf(input: {
  readonly argv: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
}): string {
  const named = reportedValueOf(input.argv, ARTIFACTS_DIRECTORY_FLAG)
  if (named !== undefined) {
    return path.resolve(named)
  }
  const configured = input.environment[ARTIFACTS_DIRECTORY_VARIABLE]
  if (configured !== undefined && configured.trim().length > 0) {
    return path.resolve(configured)
  }
  return path.join(process.cwd(), ...DEFAULT_ARTIFACTS_DIRECTORY)
}

function unreadableArgumentsIn(argv: readonly string[]): readonly string[] {
  const artifactsPosition = argv.findIndex((argument) => argument === ARTIFACTS_DIRECTORY_FLAG)
  if (artifactsPosition === -1) {
    return [...argv]
  }
  return [...argv.slice(0, artifactsPosition), ...argv.slice(artifactsPosition + 2)]
}

/** @riviere-role main */
export function parseAgentConnectOptions(input: {
  readonly argv: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
}): AgentConnectOptions {
  const artifactsDirectory = artifactsDirectoryOf(input)
  const unreadable = unreadableArgumentsIn(input.argv)
  if (unreadable.length > 0) {
    throw new UnreadableAgentConnectOption(`"${unreadable.join(' ')}" is no option of the bridge.`)
  }
  return { artifactsDirectory }
}

function planningEpicsIn(artifactsDirectory: string): EpicRepository {
  return new EpicRepository(new GitFilesystemPlanningStorageClient({ artifactsDirectory }))
}

function stageWorkPortsOf(artifactsDirectory: string): StageWorkPorts {
  const epics = planningEpicsIn(artifactsDirectory)
  return {
    artifactsDirectory,
    nowIso: new Date().toISOString(),
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    writeDocument: new WritePlanningDocument(epics),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
  }
}

function commentWorkPortsOf(artifactsDirectory: string): CommentWorkPorts {
  const epics = planningEpicsIn(artifactsDirectory)
  return {
    nowIso: new Date().toISOString(),
    replyToCommentThread: new ReplyToCommentThread(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
  }
}

function awaitingAnswerOf(candidate: {
  readonly work: AgentWork
  readonly answerPath: string
}): AwaitingAnswer {
  switch (candidate.work.kind) {
    case 'stage':
      return { kind: 'stage', pending: candidate.work.pending, answerPath: candidate.answerPath }
    case 'comment':
      return { kind: 'comment', pending: candidate.work.pending, answerPath: candidate.answerPath }
  }
}

/**
 * The work whose answer is already written down: the first work that waits on the agent and holds an
 * answer file. Only work that still waits is read, so an answer left behind by a stage somebody moved
 * on from is never written into the epic.
 */
function awaitingAnswerIn(
  works: readonly AgentWork[],
  artifactsDirectory: string,
): AwaitingAnswer | undefined {
  const found = works
    .map((work) => ({ work, answerPath: answerPathOf(work, artifactsDirectory) }))
    .find((candidate) => existsSync(candidate.answerPath))
  return found === undefined ? undefined : awaitingAnswerOf(found)
}

function stageAnsweringFrom(answer: unknown): StageQuestionAnswering {
  return { answer: async () => answer }
}

function answerWrittenIn(answerPath: string): unknown {
  const answerText = readFileSync(answerPath, 'utf8')
  try {
    return JSON.parse(answerText)
  } catch {
    throw new UnreadableAgentAnswer(answerPath)
  }
}

function isStageAnswerRefusal(error: unknown): error is Error {
  return STAGE_ANSWER_REFUSALS.some((refusal) => error instanceof refusal)
}

/**
 * An answer is taken once it is written into the epic, so the run never writes the same answer twice
 * and the next run asks for the next stage instead of reading this one back.
 */
function takeAnswer(answerPath: string): void {
  rmSync(answerPath, { force: true })
}

/**
 * The answer file written into the epic through the same commands the stand-in writes with, so an
 * answer the agent wrote by hand lands exactly as one written inside the run. Writing it is the whole
 * of the pass: nothing is said about it, and a draft it holds is written as the agent wrote it, with
 * no comment on it. A stage that refuses the answer writes nothing, and the answer stays where the
 * agent left it to be rewritten.
 */
async function writtenStageAnswerPassOf(
  awaiting: StageAnswerAwaiting,
  artifactsDirectory: string,
): Promise<AgentConnectPass | undefined> {
  const stageWriting = modelStageWriting(
    stageAnsweringFrom(answerWrittenIn(awaiting.answerPath)),
    repositoryPathsUnder(process.cwd()),
  )
  try {
    await writeStageMove({
      pending: awaiting.pending,
      ports: stageWorkPortsOf(artifactsDirectory),
      stageWriting,
    })
  } catch (error) {
    if (!isStageAnswerRefusal(error)) {
      throw error
    }
    return { lines: [error.message], exitCode: 1 }
  }
  takeAnswer(awaiting.answerPath)
  return undefined
}

/**
 * The replies written into the epic as the agent wrote them, one message per reply, and the requests
 * the round served completed. A reply the prompt does not cover writes nothing at all, and the answer
 * stays where the agent left it to be rewritten.
 */
async function writtenRepliesPassOf(
  awaiting: CommentAnswerAwaiting,
  artifactsDirectory: string,
): Promise<AgentConnectPass | undefined> {
  try {
    await writeCommentReplies({
      pending: awaiting.pending,
      ports: commentWorkPortsOf(artifactsDirectory),
      answer: answerWrittenIn(awaiting.answerPath),
    })
  } catch (error) {
    if (!isCommentReplyRefusal(error)) {
      throw error
    }
    return { lines: [error.message], exitCode: 1 }
  }
  takeAnswer(awaiting.answerPath)
  return undefined
}

/**
 * The answer written into the epic, whichever kind of work it answers. The work the epic holds says
 * which answer it takes, so a stage that waits is answered with questions or a draft and a comment
 * round is answered with replies.
 */
async function writtenAnswerPassOf(
  awaiting: AwaitingAnswer,
  artifactsDirectory: string,
): Promise<AgentConnectPass | undefined> {
  switch (awaiting.kind) {
    case 'stage':
      return writtenStageAnswerPassOf(awaiting, artifactsDirectory)
    case 'comment':
      return writtenRepliesPassOf(awaiting, artifactsDirectory)
  }
}

/**
 * What one look at the planning directory comes to. A look that wrote the agent's answer into its epic
 * ends the run whether or not a stage waits next, because the agent's move is finished and the person
 * is the one being waited on now. A look that found a stage waiting, or an answer to refuse, ends the
 * run too. A look that found neither is the bridge's own wait, and it says nothing.
 */
type AgentConnectLook =
  | { readonly kind: 'looks again' }
  | { readonly kind: 'ends the run'; readonly pass: AgentConnectPass }

function askedLookOf(lines: readonly string[]): AgentConnectLook {
  if (lines.length === 0) {
    return { kind: 'looks again' }
  }
  return { kind: 'ends the run', pass: { lines, exitCode: 0 } }
}

/**
 * The end of a look that handed in the agent's answer: the work handed back to the person, so the run
 * says nothing about it and asks for the work that waits next, if any does.
 */
function handedInLookOf(works: readonly AgentWork[], artifactsDirectory: string): AgentConnectLook {
  return {
    kind: 'ends the run',
    pass: { lines: promptLinesOf(works, artifactsDirectory), exitCode: 0 },
  }
}

/**
 * One look at the planning directory. An answer the agent left behind goes into its epic first, and
 * the work that waits next is asked for. A refused answer is all the look says, so the agent reads
 * why and writes the answer again.
 */
async function lookPassOf(options: AgentConnectOptions): Promise<AgentConnectLook> {
  const works = await worksIn(options.artifactsDirectory)
  const awaiting = awaitingAnswerIn(works, options.artifactsDirectory)
  if (awaiting === undefined) {
    return askedLookOf(promptLinesOf(works, options.artifactsDirectory))
  }
  const refusal = await writtenAnswerPassOf(awaiting, options.artifactsDirectory)
  if (refusal !== undefined) {
    return { kind: 'ends the run', pass: refusal }
  }
  return handedInLookOf(await worksIn(options.artifactsDirectory), options.artifactsDirectory)
}

function missingPlanningDirectoryPassOf(artifactsDirectory: string): AgentConnectPass {
  return {
    lines: [`The planning directory ${artifactsDirectory} is not there.`],
    exitCode: 1,
  }
}

/**
 * Looks at the planning directory until a stage waits on the agent, a comment round waits on it, or an
 * answer the bridge wrote is in its epic. A look that finds none of these says nothing, and the bridge
 * waits before it looks again: no epic is waiting on the agent yet, so there is nothing to do but wait
 * for one.
 */
async function passWhileNothingWaits(
  options: AgentConnectOptions,
  wait: AgentConnectWait,
  presence: AgentPresenceBeacon,
): Promise<AgentConnectPass> {
  for (;;) {
    presence.recordSeen()
    const look = await lookPassOf(options)
    switch (look.kind) {
      case 'looks again':
        await wait.untilNextLook()
        break
      case 'ends the run':
        return look.pass
    }
  }
}

/**
 * The bridge, driven by whichever agent reads its output. It looks at the planning directory once a
 * second and says nothing at all until work waits on the agent: a stage to open, follow up on or
 * draft, or a comment the person wrote and wants answered. The work that waits is printed as its
 * prompt and the file the answer goes in, and there the bridge ends so the agent can write. An answer
 * left in that file is written into its epic without a word, and there the bridge ends: the agent's
 * move is finished and the person is the one being waited on now, so the run says nothing when no work
 * waits next. A refused answer is printed with a non-zero exit code, because the agent has to read why
 * its answer was refused before it tries again.
 * @riviere-role main
 */
export async function runAgentConnect(input: AgentConnectInput): Promise<AgentConnectPass> {
  const options = parseAgentConnectOptions(input)
  if (!existsSync(options.artifactsDirectory)) {
    return missingPlanningDirectoryPassOf(options.artifactsDirectory)
  }
  return passWhileNothingWaits(
    options,
    input.wait ?? waitOfInterval(CHECK_INTERVAL_MS),
    input.presence,
  )
}

/**
 * Everything the bridge says that the person can act on, as one pass: what a look came to, or the
 * sentence of a refusal thrown before a look could come to anything. The shell prints these lines on
 * the channel the prompts go out on, so a refusal reaches the agent beside the prompt it answers, and
 * only an error nobody expected keeps the error channel and its stack.
 * @riviere-role main
 */
export async function agentConnectPassOf(input: AgentConnectInput): Promise<AgentConnectPass> {
  try {
    return await runAgentConnect(input)
  } catch (error) {
    if (!isRefusal(error)) {
      throw error
    }
    return { lines: [error.message], exitCode: 1 }
  }
}

async function main(): Promise<void> {
  const pass = await agentConnectPassOf({
    argv: process.argv.slice(2),
    environment: process.env,
    presence: agentPresenceBeaconIn(presenceFilePathIn(process.cwd()), { nowMs: () => Date.now() }),
  })
  for (const line of pass.lines) {
    console.log(line)
  }
  process.exitCode = pass.exitCode
}

if (import.meta.url === `file://${process.argv[1]}`) {
  void main().catch((error: unknown) => {
    console.error('[agent connect] failed', error)
    process.exitCode = 1
  })
}
