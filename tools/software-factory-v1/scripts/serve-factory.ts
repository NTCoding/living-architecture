import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { accessSync, constants, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { StageQuestionCliArgsUnreadable } from './ai-cli-stage-question-answering'
import { DEMO_EPIC_SLUG } from './demo-comment-threads'
import { SANDBOX_FLAG, sandboxDirectoryOf, sandboxPathsIn } from './seed-sandbox'

const requireFromHere = createRequire(import.meta.url)

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const REPOSITORY_ROOT = path.resolve(FACTORY_ROOT, '../..')
const BFF_ENTRYPOINT = path.join(FACTORY_ROOT, 'apps', 'bff', 'src', 'shell', 'main.ts')
const AGENT_ENTRYPOINT = path.join(FACTORY_ROOT, 'scripts', 'mock-agent.ts')
const SEED_ENTRYPOINT = path.join(FACTORY_ROOT, 'scripts', 'seed-sandbox.ts')
const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_ROOT, 'artifacts', 'planning', 'PRDs')
const WEB_APP_PROJECT = '@software-factory/web'
const LOOPBACK_HOST = '127.0.0.1'
const DEFAULT_PORT = 4848
const LIVE_FLAG = '--live'
const PORT_FLAG = '--port'
const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const ASSISTANT_COMMAND = 'pi'
const ASSISTANT_MODEL = 'opencode-go/deepseek-v4.1-flash'
const ASSISTANT_ARGS: readonly string[] = [
  '--print',
  '--mode',
  'text',
  '--model',
  ASSISTANT_MODEL,
  '--thinking',
  'high',
  '--no-tools',
]
const STAGE_QUESTION_CLI_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI'
const STAGE_QUESTION_CLI_ARGS_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI_ARGS'
const NODE_SOURCE_CONDITION = '--conditions=@living-architecture/source'
const WEB_APP_MODE_VARIABLE = 'VITE_FACTORY_MODE'
const WEB_APP_BFF_MODE = 'bff'

type RunEnvironment = Readonly<Record<string, string | undefined>>

interface AssistantChoice {
  readonly command: string
  readonly args: readonly string[]
}

interface FactoryFullPlanBase {
  readonly port: number
  readonly artifactsDirectory: string
  readonly assistant: AssistantChoice
}

interface RehearsalPlan extends FactoryFullPlanBase {
  readonly mode: 'rehearsal'
  readonly sandboxDirectory: string
  readonly telemetryDatabasePath: string
  readonly issuesFilePath: string
}

interface LivePlan extends FactoryFullPlanBase {
  readonly mode: 'live'
}

type FactoryFullPlan = RehearsalPlan | LivePlan

interface FactoryFullPlanInput {
  readonly argv: readonly string[]
  readonly environment: RunEnvironment
}

interface FactoryFullCommand {
  readonly entrypoint: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string>>
}

interface LaunchedFactoryProcess {
  readonly stop: () => void
  readonly whenStopped: (listener: (exitCode: number) => void) => void
}

interface FactoryFullRuntime {
  readonly buildWebApp: () => void
  readonly seedSandbox: (sandboxDirectory: string) => void
  readonly epicSlugsIn: (artifactsDirectory: string) => readonly string[]
  readonly launch: (command: FactoryFullCommand) => LaunchedFactoryProcess
  readonly onInterrupt: (stop: () => void) => void
  readonly finishWith: (exitCode: number) => void
  readonly tell: (lines: readonly string[]) => void
}

interface FactoryFullRun {
  readonly argv: readonly string[]
  readonly environment: RunEnvironment
  readonly runtime: FactoryFullRuntime
}

/** @riviere-role cli-error */
export class MissingArtifactsDirectoryValue extends Error {
  constructor() {
    super(`${ARTIFACTS_DIRECTORY_FLAG} needs the directory the run should read.`)
    this.name = 'MissingArtifactsDirectoryValue'
  }
}

/** @riviere-role cli-error */
export class MissingPortValue extends Error {
  constructor() {
    super(`${PORT_FLAG} needs a port number to listen on.`)
    this.name = 'MissingPortValue'
  }
}

/** @riviere-role cli-error */
export class UnreadablePort extends Error {
  constructor(reported: string) {
    super(`${PORT_FLAG} needs a positive whole number, and "${reported}" is not one.`)
    this.name = 'UnreadablePort'
  }
}

/** @riviere-role cli-error */
export class AssistantNotOnPath extends Error {
  constructor(command: string) {
    super(
      `The factory writes every stage's questions with an assistant, and "${command}" is not on PATH. Put it on PATH, or set ${STAGE_QUESTION_CLI_VARIABLE} to the assistant this run should ask.`,
    )
    this.name = 'AssistantNotOnPath'
  }
}

/**
 * Whether the run can name this command: an absolute path is the file itself, and any other name is
 * looked for in the run's own PATH, the same way the shell that started it would.
 * @riviere-role main
 */
export function executableOnPath(command: string, searchPath: string | undefined): boolean {
  if (path.isAbsolute(command)) {
    return isExecutableFile(command)
  }
  if (searchPath === undefined) {
    return false
  }
  return searchPath
    .split(path.delimiter)
    .some((directory) => isExecutableFile(path.join(directory, command)))
}

/**
 * The plan the run follows before it starts anything: the sandbox it rehearses in, or the PRDs the
 * owner plans in, and the assistant that writes each stage's questions and draft.
 * @riviere-role main
 */
export function factoryFullPlanOf(input: FactoryFullPlanInput): FactoryFullPlan {
  const assistant = assistantOf(input.environment)
  if (!executableOnPath(assistant.command, input.environment['PATH'])) {
    throw new AssistantNotOnPath(assistant.command)
  }
  const port = portOf(input.argv)
  if (input.argv.includes(LIVE_FLAG)) {
    return {
      mode: 'live',
      port,
      assistant,
      artifactsDirectory: liveArtifactsDirectoryOf(input.argv),
    }
  }
  const sandboxDirectory = sandboxDirectoryOf(input.argv)
  const sandboxPaths = sandboxPathsIn(sandboxDirectory)
  return {
    mode: 'rehearsal',
    port,
    assistant,
    sandboxDirectory,
    artifactsDirectory: sandboxPaths.artifactsDirectory,
    telemetryDatabasePath: sandboxPaths.telemetryDatabasePath,
    issuesFilePath: sandboxPaths.issuesFilePath,
  }
}

/**
 * The BFF the owner opens in a browser. A rehearsal reads the sandbox it just seeded and writes its
 * telemetry there; a live run reads the PRDs the owner plans in and leaves telemetry to the BFF.
 * @riviere-role main
 */
export function bffCommandOf(plan: FactoryFullPlan): FactoryFullCommand {
  return {
    entrypoint: BFF_ENTRYPOINT,
    args: [
      '--artifacts-dir',
      plan.artifactsDirectory,
      ...telemetryArgumentsOf(plan),
      ...trackerArgumentsOf(plan),
      '--port',
      String(plan.port),
    ],
    environment: { NODE_OPTIONS: NODE_SOURCE_CONDITION },
  }
}

/**
 * The agent that writes the stages' questions and drafts. It reads the same tracker the BFF reads,
 * so the issues it opens through `gh` are the ones the app shows.
 * @riviere-role main
 */
export function agentCommandOf(plan: FactoryFullPlan): FactoryFullCommand {
  return {
    entrypoint: AGENT_ENTRYPOINT,
    args: ['--artifacts-dir', plan.artifactsDirectory, ...trackerArgumentsOf(plan)],
    environment: {
      NODE_OPTIONS: NODE_SOURCE_CONDITION,
      [STAGE_QUESTION_CLI_VARIABLE]: plan.assistant.command,
      [STAGE_QUESTION_CLI_ARGS_VARIABLE]: JSON.stringify(plan.assistant.args),
    },
  }
}

/**
 * The few lines the owner needs to start working: where the app is, which sandbox a rehearsal
 * serves, which epic to open, which assistant writes the stages, and how to stop the run.
 * @riviere-role main
 */
export function announcementOf(
  plan: FactoryFullPlan,
  epicSlugs: readonly string[],
): readonly string[] {
  return [
    `The factory is up at ${addressOf(plan)}.`,
    ...sandboxLineOf(plan),
    epicLineOf(plan, epicToOpenOf(epicSlugs)),
    `Assistant: ${[plan.assistant.command, ...plan.assistant.args].join(' ')}`,
    'Stop it with Ctrl-C.',
  ]
}

/**
 * One run of the whole factory: the web app built for the BFF, the BFF, the agent, and both of them
 * stopped together. Everything it touches outside this process is a runtime, so a test can follow a
 * run without starting one.
 * @riviere-role main
 */
export function runFactoryFull(run: FactoryFullRun): void {
  const plan = factoryFullPlanOf(run)
  if (plan.mode === 'rehearsal') {
    run.runtime.seedSandbox(plan.sandboxDirectory)
  }
  run.runtime.buildWebApp()
  const server = run.runtime.launch(bffCommandOf(plan))
  const agent = run.runtime.launch(agentCommandOf(plan))
  const stopBoth = (): void => {
    agent.stop()
    server.stop()
  }
  run.runtime.onInterrupt(stopBoth)
  server.whenStopped((exitCode) => {
    stopBoth()
    run.runtime.finishWith(exitCode)
  })
  run.runtime.tell(announcementOf(plan, run.runtime.epicSlugsIn(plan.artifactsDirectory)))
}

/**
 * The epics the app will show, read from the artifacts directory the BFF was pointed at. The sandbox
 * seeds a demo epic the app itself links to, so a rehearsal opens that one whenever it is there.
 * @riviere-role main
 */
export function epicDirectoriesIn(artifactsDirectory: string): readonly string[] {
  return readdirSync(artifactsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((earlier, later) => earlier.localeCompare(later))
}

function epicToOpenOf(epicSlugs: readonly string[]): string | undefined {
  return epicSlugs.includes(DEMO_EPIC_SLUG) ? DEMO_EPIC_SLUG : epicSlugs[0]
}

function sandboxLineOf(plan: FactoryFullPlan): readonly string[] {
  if (plan.mode === 'live') {
    return []
  }
  return [`Sandbox: ${plan.sandboxDirectory}`]
}

function epicLineOf(plan: FactoryFullPlan, epicSlug: string | undefined): string {
  if (epicSlug === undefined) {
    return 'No epic yet: create one in the app.'
  }
  return `Epic to open: ${addressOf(plan)}epics/${epicSlug}`
}

function addressOf(plan: FactoryFullPlan): string {
  return `http://${LOOPBACK_HOST}:${String(plan.port)}/`
}

function trackerArgumentsOf(plan: FactoryFullPlan): readonly string[] {
  if (plan.mode === 'rehearsal') {
    return ['--issue-tracker', 'fixture', '--issues-file', plan.issuesFilePath]
  }
  return ['--issue-tracker', 'github']
}

function telemetryArgumentsOf(plan: FactoryFullPlan): readonly string[] {
  if (plan.mode === 'rehearsal') {
    return ['--mastra-db', plan.telemetryDatabasePath]
  }
  return []
}

function assistantOf(environment: RunEnvironment): AssistantChoice {
  return {
    command: configuredValueOf(environment, STAGE_QUESTION_CLI_VARIABLE) ?? ASSISTANT_COMMAND,
    args: assistantArgsOf(configuredValueOf(environment, STAGE_QUESTION_CLI_ARGS_VARIABLE)),
  }
}

function assistantArgsOf(configured: string | undefined): readonly string[] {
  if (configured === undefined) {
    return ASSISTANT_ARGS
  }
  return readArguments(configured)
}

function readArguments(configured: string): readonly string[] {
  const parsed = parsedJson(configured)
  if (!Array.isArray(parsed) || !parsed.every((argument) => typeof argument === 'string')) {
    throw new StageQuestionCliArgsUnreadable(configured)
  }
  return parsed
}

function parsedJson(configured: string): unknown {
  try {
    return JSON.parse(configured)
  } catch {
    throw new StageQuestionCliArgsUnreadable(configured)
  }
}

function configuredValueOf(environment: RunEnvironment, variable: string): string | undefined {
  const value = environment[variable]
  return value === undefined || value === '' ? undefined : value
}

/**
 * The PRDs the live run reads. A run that names its own directory reads that one, so an owner can
 * point the factory at the PRDs this repository keeps today while the migration is still a branch.
 */
function liveArtifactsDirectoryOf(argv: readonly string[]): string {
  const flagIndex = argv.indexOf(ARTIFACTS_DIRECTORY_FLAG)
  if (flagIndex === -1) {
    return LIVE_ARTIFACTS_DIRECTORY
  }
  const reported = argv[flagIndex + 1]
  if (reported === undefined) {
    throw new MissingArtifactsDirectoryValue()
  }
  return reported
}

function portOf(argv: readonly string[]): number {
  const valueIndex = argv.indexOf(PORT_FLAG)
  if (valueIndex === -1) {
    return DEFAULT_PORT
  }
  const reported = argv[valueIndex + 1]
  if (reported === undefined) {
    throw new MissingPortValue()
  }
  const port = Number.parseInt(reported, 10)
  if (Number.isNaN(port) || port <= 0) {
    throw new UnreadablePort(reported)
  }
  return port
}

function isExecutableFile(filePath: string): boolean {
  try {
    accessSync(filePath, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function factoryFullRuntime(): FactoryFullRuntime {
  return {
    buildWebApp: buildWebAppInBffMode,
    seedSandbox: seedSandboxForRun,
    epicSlugsIn: epicDirectoriesIn,
    launch: launchChildProcess,
    onInterrupt: stopOnInterrupt,
    finishWith: (exitCode) => {
      process.exitCode = exitCode
    },
    tell: (lines) => lines.forEach((line) => process.stdout.write(`${line}\n`)),
  }
}

/**
 * The seed writes the sandbox through promises it does not wait on, so a run that seeded in this
 * process would read the artifacts directory before the epics landed in it. Seeded as a process of
 * its own, the seed is over before the run goes on.
 */
function seedSandboxForRun(sandboxDirectory: string): void {
  execFileSync(process.execPath, [tsxCliPath(), SEED_ENTRYPOINT, SANDBOX_FLAG, sandboxDirectory], {
    cwd: REPOSITORY_ROOT,
    stdio: 'inherit',
  })
}

function buildWebAppInBffMode(): void {
  execFileSync(process.execPath, [nxCliPath(), 'build', WEB_APP_PROJECT], {
    cwd: REPOSITORY_ROOT,
    env: { ...process.env, [WEB_APP_MODE_VARIABLE]: WEB_APP_BFF_MODE },
    stdio: 'inherit',
  })
}

function launchChildProcess(command: FactoryFullCommand): LaunchedFactoryProcess {
  return launchedProcessOf(
    spawn(process.execPath, [tsxCliPath(), command.entrypoint, ...command.args], {
      cwd: REPOSITORY_ROOT,
      env: { ...process.env, ...command.environment },
      stdio: 'inherit',
    }),
  )
}

/**
 * The handle the run stops a started process with, and the code it reports when that process stops
 * on its own. A process killed by a signal reports no code of its own, and the run treats it as a
 * failure rather than as a finished run.
 * @riviere-role main
 */
export function launchedProcessOf(child: ChildProcess): LaunchedFactoryProcess {
  return {
    stop: () => {
      child.kill()
    },
    whenStopped: (listener) => {
      child.on('exit', (exitCode) => listener(exitCode ?? 1))
    },
  }
}

function stopOnInterrupt(stop: () => void): void {
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

function nxCliPath(): string {
  return requireFromHere.resolve('nx/bin/nx.js')
}

function tsxCliPath(): string {
  return path.join(path.dirname(requireFromHere.resolve('tsx/package.json')), 'dist', 'cli.mjs')
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  try {
    runFactoryFull({
      argv: process.argv.slice(2),
      environment: process.env,
      runtime: factoryFullRuntime(),
    })
  } catch (error: unknown) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
