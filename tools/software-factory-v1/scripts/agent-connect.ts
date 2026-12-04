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
import { cliStageQuestionAnswering, type StageQuestionCli } from './ai-cli-stage-question-answering'
import {
  modelStageWriting,
  StageFollowUpCountNotTwo,
  StageQuestionCountNotFour,
  UnreadableStageQuestionAnswer,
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
  writeStageMove,
  type StageWorkPending,
  type StageWorkPorts,
} from './stage-work'

const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const ONCE_FLAG = '--once'
const ARTIFACTS_DIRECTORY_VARIABLE = 'FACTORY_ARTIFACTS_DIR'
const CLI_VARIABLE = 'AGENT_CONNECT_CLI'
const CLI_ARGS_VARIABLE = 'AGENT_CONNECT_ARGS'
const DEFAULT_CLI = 'pi'
const DEFAULT_CLI_ARGS: readonly string[] = [
  '--print',
  '--mode',
  'text',
  '--model',
  'opencode-go/deepseek-v4.1-flash',
  '--thinking',
  'high',
  '--no-tools',
]
const DEFAULT_ARTIFACTS_DIRECTORY: readonly string[] = [
  'tools',
  'software-factory-v1',
  'artifacts',
  'planning',
  'PRDs',
]
const NOTHING_WAITING_LINE = 'No stage is waiting on the agent.'
const NOTHING_SAID_YET: readonly string[] = []
const ASKING_TIME_BUDGET_SECONDS = 180
const PASS_PAUSE_MS = 1000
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
    super(
      `The agent bridge takes "${ARTIFACTS_DIRECTORY_FLAG} <path>" and "${ONCE_FLAG}", and this is not: ${detail}`,
    )
    this.name = 'UnreadableAgentConnectOption'
  }
}

/**
 * The bridge asks whatever agent CLI the run names, so the arguments it hands that CLI are a JSON
 * array of strings the person wrote. Anything else is refused rather than passed on.
 * @riviere-role cli-error
 */
export class UnreadableAgentConnectArgs extends Error {
  constructor(reported: string) {
    super(`The ${CLI_ARGS_VARIABLE} must be a JSON array of strings, and this is not: ${reported}`)
    this.name = 'UnreadableAgentConnectArgs'
  }
}

/** @riviere-role main */
export interface AgentConnectOptions {
  readonly artifactsDirectory: string
  readonly once: boolean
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
  readonly pauseBetweenPasses: () => Promise<void>
  readonly report: (line: string) => void
}

interface AgentConnectRun {
  readonly options: AgentConnectOptions
  readonly input: AgentConnectInput
}

function reportedValueOf(argv: readonly string[], flag: string): string | undefined {
  const index = argv.findIndex((argument) => argument === flag)
  if (index === -1) {
    return undefined
  }
  const value = argv[index + 1]
  if (value === undefined || VALUE_FLAGS.some((known) => known === value) || value === ONCE_FLAG) {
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
  const consumed = artifactsPosition === -1 ? [] : [artifactsPosition, artifactsPosition + 1]
  return argv.filter((argument, position) => argument !== ONCE_FLAG && !consumed.includes(position))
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
  return { artifactsDirectory, once: input.argv.includes(ONCE_FLAG) }
}

function cliArgsOf(configured: string | undefined): readonly string[] {
  if (configured === undefined || configured === '') {
    return DEFAULT_CLI_ARGS
  }
  const parsed = parsedArgsOf(configured)
  if (!Array.isArray(parsed) || !parsed.every((argument) => typeof argument === 'string')) {
    throw new UnreadableAgentConnectArgs(configured)
  }
  return parsed
}

function parsedArgsOf(configured: string): unknown {
  try {
    return JSON.parse(configured)
  } catch {
    throw new UnreadableAgentConnectArgs(configured)
  }
}

/**
 * The agent CLI the bridge talks to: the command the run names, else pi, with the arguments the run
 * names for it. The bridge knows nothing about which agent it is, so it asks whichever one the
 * person running it is signed in to.
 * @riviere-role main
 */
export function agentConnectCliOf(
  environment: Readonly<Record<string, string | undefined>>,
): StageQuestionCli {
  return {
    command: environment[CLI_VARIABLE] ?? DEFAULT_CLI,
    args: cliArgsOf(environment[CLI_ARGS_VARIABLE]),
    timeoutSeconds: ASKING_TIME_BUDGET_SECONDS,
  }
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
 * The first stage with work the agent can do now, read over the epics the run still holds. One stage
 * per pass is the point: the bridge hands the agent one piece of work, waits for its answer, writes
 * that answer down, and only then looks for the next.
 */
async function nextStageWorkIn(artifactsDirectory: string): Promise<StageWorkPending | undefined> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const pending = await Promise.all(
    activeEpics.epics.map((epic) => stageWorkOfEpic(epic.slug, storage)),
  )
  return pending.find((candidate) => candidate !== undefined)
}

function isStageAnswerRefusal(error: unknown): error is Error {
  return STAGE_ANSWER_REFUSALS.some((refusal) => error instanceof refusal)
}

async function writtenPassOf(
  pending: StageWorkPending,
  artifactsDirectory: string,
  environment: Readonly<Record<string, string | undefined>>,
): Promise<AgentConnectPass> {
  const stageWriting = modelStageWriting(
    cliStageQuestionAnswering(agentConnectCliOf(environment)),
    repositoryPathsUnder(process.cwd()),
  )
  try {
    const line = await writeStageMove({
      pending,
      ports: portsOf(artifactsDirectory),
      stageWriting,
    })
    return { lines: [line], exitCode: 0 }
  } catch (error) {
    if (!isStageAnswerRefusal(error)) {
      throw error
    }
    return { lines: [error.message], exitCode: 1 }
  }
}

async function bridgePassOf(run: AgentConnectRun): Promise<AgentConnectPass> {
  const pending = await nextStageWorkIn(run.options.artifactsDirectory)
  if (pending === undefined) {
    return { lines: [NOTHING_WAITING_LINE], exitCode: 0 }
  }
  return writtenPassOf(pending, run.options.artifactsDirectory, run.input.environment)
}

/**
 * The bridge itself: one stage's work asked of the agent CLI, written down, said out loud, and then
 * the next pass. A pass that says what the pass before it said holds its tongue, so a bridge with
 * nothing to do does not print the same line every second. A run told to go once stops after the
 * first pass, which is how a test drives it and how a person checks one stage by hand.
 * @riviere-role main
 */
export async function runAgentConnect(input: AgentConnectInput): Promise<AgentConnectPass> {
  return passesOf({ options: parseAgentConnectOptions(input), input }, NOTHING_SAID_YET)
}

async function passesOf(
  run: AgentConnectRun,
  linesSaidLastTime: readonly string[],
): Promise<AgentConnectPass> {
  const pass = await bridgePassOf(run)
  if (pass.lines.join('\n') !== linesSaidLastTime.join('\n')) {
    for (const line of pass.lines) {
      run.input.report(line)
    }
  }
  if (run.options.once) {
    return pass
  }
  await run.input.pauseBetweenPasses()
  return passesOf(run, pass.lines)
}

function pauseOf(milliseconds: number): () => Promise<void> {
  return () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, milliseconds)
    })
}

async function main(): Promise<void> {
  const pass = await runAgentConnect({
    argv: process.argv.slice(2),
    environment: process.env,
    pauseBetweenPasses: pauseOf(PASS_PAUSE_MS),
    report: (line) => console.log(line),
  })
  process.exitCode = pass.exitCode
}

if (import.meta.url === `file://${process.argv[1]}`) {
  void main().catch((error: unknown) => {
    console.error('[agent connect] failed', error)
    process.exitCode = 1
  })
}
