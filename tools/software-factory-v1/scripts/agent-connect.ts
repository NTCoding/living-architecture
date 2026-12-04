import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  ListEpics,
  RecordAgentEdit,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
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
import {
  pendingStageWorkOf,
  stageWorkPromptOf,
  writeStageMove,
  type StageWorkPending,
  type StageWorkPorts,
} from './stage-work'

const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const ARTIFACTS_DIRECTORY_VARIABLE = 'FACTORY_ARTIFACTS_DIR'
const DEFAULT_ARTIFACTS_DIRECTORY: readonly string[] = [
  'tools',
  'software-factory-v1',
  'artifacts',
  'planning',
  'PRDs',
]
const AGENT_SKILL_SEGMENTS: readonly string[] = [
  '.agents',
  'skills',
  'connect-to-factory',
  'SKILL.md',
]
const AGENT_ANSWER_FILE_NAME = '.agent-answer.json'
const NOTHING_WAITING_LINE = 'No stage is waiting on the agent.'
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
    super(`The answer in ${answerPath} is not JSON, so the stage it answers cannot be written.`)
    this.name = 'UnreadableAgentAnswer'
  }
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

/** @riviere-role main */
export interface AgentConnectInput {
  readonly argv: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
}

interface StageAwaitingAnswer {
  readonly pending: StageWorkPending
  readonly answerPath: string
}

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

function agentSkillPath(): string {
  return path.join(process.cwd(), ...AGENT_SKILL_SEGMENTS)
}

/**
 * Where the answer to a stage goes: a file beside the epic's planning documents, named at the top of
 * the epic's directory so the documents the page lists never include it. The run prints this path and
 * reads it again, so nothing is passed between the two runs but the file itself.
 */
function agentAnswerPathIn(artifactsDirectory: string, epicSlug: string): string {
  return path.join(artifactsDirectory, epicSlug, AGENT_ANSWER_FILE_NAME)
}

function portsOf(artifactsDirectory: string): StageWorkPorts {
  const epics = new EpicRepository(new GitFilesystemPlanningStorageClient({ artifactsDirectory }))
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

async function stageWorkOfEpic(
  epicSlug: string,
  storage: GitFilesystemPlanningStorageClient,
): Promise<StageWorkPending | undefined> {
  return pendingStageWorkOf({
    epicSlug,
    workspace: await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({ epicSlug }),
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
  })
}

/**
 * The stage each active epic waits on the agent for, in the order the epics are held. A stage whose
 * last round the person is still answering waits on the person instead, so it is no work at all.
 */
async function pendingStagesIn(artifactsDirectory: string): Promise<readonly StageWorkPending[]> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const pending = await Promise.all(
    activeEpics.epics.map((epic) => stageWorkOfEpic(epic.slug, storage)),
  )
  return pending.filter((candidate): candidate is StageWorkPending => candidate !== undefined)
}

/**
 * The stage whose answer is already written down: the first epic that waits on the agent and holds an
 * answer file. Only a stage that still waits is read, so an answer left behind by a stage somebody
 * moved on from is never written into the epic.
 */
function awaitingAnswerIn(
  pendingStages: readonly StageWorkPending[],
  artifactsDirectory: string,
): StageAwaitingAnswer | undefined {
  return pendingStages
    .map((pending) => ({
      pending,
      answerPath: agentAnswerPathIn(artifactsDirectory, pending.working.epicSlug),
    }))
    .find((candidate) => existsSync(candidate.answerPath))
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
 * answer the agent wrote by hand lands exactly as one written inside the run. A stage that refuses the
 * answer writes nothing, and the answer stays where the agent left it to be rewritten.
 */
async function writtenAnswerPassOf(
  awaiting: StageAwaitingAnswer,
  artifactsDirectory: string,
): Promise<AgentConnectPass> {
  const stageWriting = modelStageWriting(
    stageAnsweringFrom(answerWrittenIn(awaiting.answerPath)),
    repositoryPathsUnder(process.cwd()),
  )
  try {
    const line = await writeStageMove({
      pending: awaiting.pending,
      ports: portsOf(artifactsDirectory),
      stageWriting,
    })
    takeAnswer(awaiting.answerPath)
    return { lines: [`Wrote the answer: ${line}`], exitCode: 0 }
  } catch (error) {
    if (!isStageAnswerRefusal(error)) {
      throw error
    }
    return { lines: [error.message], exitCode: 1 }
  }
}

/**
 * What the agent is asked to do next: the handbook it reads first, the prompt of the stage that waits,
 * and the file its answer goes in. Nothing waiting needs no prompt, so the run says so and nothing
 * else.
 */
function nextPromptPassOf(
  pendingStages: readonly StageWorkPending[],
  artifactsDirectory: string,
): AgentConnectPass {
  const handbookLine = `Agent skill: ${agentSkillPath()}`
  const firstStage = pendingStages.at(0)
  if (firstStage === undefined) {
    return { lines: [handbookLine, NOTHING_WAITING_LINE], exitCode: 0 }
  }
  return {
    lines: [
      handbookLine,
      stageWorkPromptOf(firstStage),
      `Answer file: ${agentAnswerPathIn(artifactsDirectory, firstStage.working.epicSlug)}`,
    ],
    exitCode: 0,
  }
}

function joinedPassOf(first: AgentConnectPass, second: AgentConnectPass): AgentConnectPass {
  return {
    lines: [...first.lines, ...second.lines],
    exitCode: first.exitCode === 0 ? second.exitCode : first.exitCode,
  }
}

async function connectPassOf(options: AgentConnectOptions): Promise<AgentConnectPass> {
  const pendingStages = await pendingStagesIn(options.artifactsDirectory)
  const awaiting = awaitingAnswerIn(pendingStages, options.artifactsDirectory)
  if (awaiting === undefined) {
    return nextPromptPassOf(pendingStages, options.artifactsDirectory)
  }
  const answerPass = await writtenAnswerPassOf(awaiting, options.artifactsDirectory)
  const stagesAwaiting =
    answerPass.exitCode === 0
      ? await pendingStagesIn(options.artifactsDirectory)
      : [awaiting.pending]
  return joinedPassOf(answerPass, nextPromptPassOf(stagesAwaiting, options.artifactsDirectory))
}

/**
 * One pass of the bridge, driven by whichever agent reads its output. The pass writes the answer the
 * agent left behind into its epic, then says what the next stage needs as a prompt and where the answer
 * goes. A pass that answered nothing asks for the work straight away, and a pass nothing waits on says
 * so, so a run always ends by saying where the run stands.
 * @riviere-role main
 */
export async function runAgentConnect(input: AgentConnectInput): Promise<AgentConnectPass> {
  return connectPassOf(parseAgentConnectOptions(input))
}

async function main(): Promise<void> {
  const pass = await runAgentConnect({
    argv: process.argv.slice(2),
    environment: process.env,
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
