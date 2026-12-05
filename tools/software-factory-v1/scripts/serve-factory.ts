import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { DEMO_EPIC_SLUG } from './demo-comment-threads'
import {
  factoryFullPlanOf,
  type FactoryAgentChoice,
  type FactoryFullPlan,
} from './factory-full-plan'
import { requireReadablePlanningDirectoryOf } from './planning-directory'
import { SANDBOX_FLAG, sandboxPathsIn } from './seed-sandbox'

const requireFromHere = createRequire(import.meta.url)

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const REPOSITORY_ROOT = path.resolve(FACTORY_ROOT, '../..')
const BFF_ENTRYPOINT = path.join(FACTORY_ROOT, 'apps', 'bff', 'src', 'shell', 'main.ts')
const AGENT_ENTRYPOINT = path.join(FACTORY_ROOT, 'scripts', 'mock-agent.ts')
const SEED_ENTRYPOINT = path.join(FACTORY_ROOT, 'scripts', 'seed-sandbox.ts')
const AGENT_SKILL_FILE = path.join(FACTORY_ROOT, 'skills', 'connect-to-factory', 'SKILL.md')
const WEB_APP_DIRECTORY = path.join(FACTORY_ROOT, 'apps', 'web')
const VITE_ENTRYPOINT = path.join(
  path.dirname(requireFromHere.resolve('vite/package.json')),
  'bin',
  'vite.js',
)
const WEB_APP_PROJECT = '@software-factory/web'
const LOOPBACK_HOST = '127.0.0.1'
const NODE_SOURCE_CONDITION = '--conditions=@living-architecture/source'
const WEB_APP_MODE_VARIABLE = 'VITE_FACTORY_MODE'
const WEB_APP_BFF_MODE = 'bff'
const BFF_ORIGIN_VARIABLE = 'FACTORY_BFF_ORIGIN'
const WEB_APP_ANSWER_ATTEMPTS = 120
const WEB_APP_ANSWER_INTERVAL = 250
const PI_ASSISTANT = 'pi'
const PI_ARGUMENTS: readonly string[] = [
  '--print',
  '--mode',
  'text',
  '--model',
  'opencode-go/deepseek-v4.1-flash',
  '--thinking',
  'high',
  '--no-tools',
]
const STAGE_QUESTION_CLI_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI'
const STAGE_QUESTION_CLI_ARGS_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI_ARGS'

/** @riviere-role cli-error */
export class UnansweredWebApp extends Error {
  constructor(address: string, attempts: number) {
    super(`The web app did not answer at ${address} after ${String(attempts)} tries.`)
    this.name = 'UnansweredWebApp'
  }
}

/** @riviere-role main */
export interface FactoryFullCommand {
  readonly entrypoint: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string>>
  readonly workingDirectory: string
  readonly startsChildProcesses: boolean
}

/** @riviere-role main */
export interface LaunchedFactoryProcess {
  readonly stop: () => void
  readonly whenStopped: (listener: (exitCode: number) => void) => void
}

/** @riviere-role main */
export interface FactoryFullRuntime {
  readonly buildWebApp: () => void
  readonly seedSandbox: (sandboxDirectory: string) => void
  readonly epicSlugsIn: (artifactsDirectory: string) => readonly string[]
  readonly launch: (command: FactoryFullCommand) => LaunchedFactoryProcess
  readonly waitUntilWebAppAnswers: (address: string) => Promise<void>
  readonly onInterrupt: (stop: () => void) => void
  readonly finishWith: (exitCode: number) => void
  readonly tell: (lines: readonly string[]) => void
}

/** @riviere-role main */
export interface FactoryFullRun {
  readonly argv: readonly string[]
  readonly runtime: FactoryFullRuntime
}

/**
 * The BFF the owner opens in a browser. A run that reads the sandbox reads the planning it seeded
 * and writes its telemetry there; a run that reads the real PRDs leaves telemetry to the BFF. The
 * issue store and the artifacts directory follow their own switch, not this one.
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
      '--agent',
      plan.agent,
      '--port',
      String(plan.port),
    ],
    environment: { NODE_OPTIONS: NODE_SOURCE_CONDITION },
    workingDirectory: REPOSITORY_ROOT,
    startsChildProcesses: false,
  }
}

/**
 * The page a person opens. A run that serves the sources starts Vite on the web app directory, so
 * the browser gets the app compiled from the files on disk on each refresh, and points its proxy at
 * the BFF this run listens on. A run that serves the bundle starts nothing here: it compiled the app
 * before it launched the BFF, and the BFF serves the files it wrote.
 * @riviere-role main
 */
export function webAppCommandOf(plan: FactoryFullPlan): FactoryFullCommand | undefined {
  switch (plan.webAppDelivery) {
    case 'source':
      return {
        entrypoint: VITE_ENTRYPOINT,
        args: ['--port', String(plan.webPort), '--strictPort', '--host', LOOPBACK_HOST],
        environment: {
          [WEB_APP_MODE_VARIABLE]: WEB_APP_BFF_MODE,
          [BFF_ORIGIN_VARIABLE]: bffOriginOf(plan),
        },
        workingDirectory: WEB_APP_DIRECTORY,
        startsChildProcesses: true,
      }
    case 'release':
      return undefined
  }
}

/**
 * The agent a testing run starts for itself. It asks pi to write each stage's questions and draft,
 * which is the only place pi appears in a run. It reads the same tracker the BFF reads, so the
 * issues it opens are the ones the app shows.
 * @riviere-role main
 */
export function piAgentCommandOf(plan: FactoryFullPlan): FactoryFullCommand {
  return {
    entrypoint: AGENT_ENTRYPOINT,
    args: ['--artifacts-dir', plan.artifactsDirectory, ...trackerArgumentsOf(plan)],
    environment: {
      NODE_OPTIONS: NODE_SOURCE_CONDITION,
      [STAGE_QUESTION_CLI_VARIABLE]: PI_ASSISTANT,
      [STAGE_QUESTION_CLI_ARGS_VARIABLE]: JSON.stringify(PI_ARGUMENTS),
    },
    workingDirectory: REPOSITORY_ROOT,
    startsChildProcesses: false,
  }
}

/**
 * The few lines the owner needs to start working: where the app is, which of the three switches is
 * real in plain words, which epic to open, and how to stop the run.
 * @riviere-role main
 */
export function announcementOf(
  plan: FactoryFullPlan,
  epicSlugs: readonly string[],
): readonly string[] {
  return [
    `The factory is up at ${addressOf(plan)}.`,
    ...agentLinesOf(plan.agent),
    dataLineOf(plan),
    issuesLineOf(plan),
    epicLineOf(plan, epicToOpenOf(epicSlugs)),
    'Stop it with Ctrl-C.',
  ]
}

/**
 * One run of the whole factory: the BFF, the page it serves or the Vite that compiles it, the
 * testing agent when the run starts one, and all of them stopped together. Everything it touches
 * outside this process is a runtime, so a test can follow a run without starting one.
 * @riviere-role main
 */
export async function runFactoryFull(run: FactoryFullRun): Promise<void> {
  const plan = factoryFullPlanOf(run)
  requireReadablePlanningDirectoryOf(plan)
  seedSandboxOf(plan, run.runtime)
  buildWebAppOf(plan, run.runtime)
  const bff = run.runtime.launch(bffCommandOf(plan))
  const webApp = await launchWebAppOf(plan, run.runtime, bff)
  const agents = agentCommandsOf(plan).map((command) => run.runtime.launch(command))
  const stopAll = (): void => {
    agents.forEach((agent) => agent.stop())
    webApp?.stop()
    bff.stop()
  }
  run.runtime.onInterrupt(stopAll)
  bff.whenStopped((exitCode) => {
    stopAll()
    run.runtime.finishWith(exitCode)
  })
  run.runtime.tell(announcementOf(plan, run.runtime.epicSlugsIn(plan.artifactsDirectory)))
}

/**
 * Waits for the page to answer before the run announces where it is, so the address a person is
 * told is one they can open. It waits on the address rather than on the process, because Vite
 * compiles the app on the first request it gets. The wait is bounded: a page that never answers is
 * reported by naming the address that stayed silent.
 * @riviere-role main
 */
export async function waitUntilWebAppAnswers(address: string, attempts: number): Promise<void> {
  if (await answersWithin(address, attempts)) {
    return
  }
  throw new UnansweredWebApp(address, attempts)
}

/**
 * The epics the app will show, read from the artifacts directory the BFF was pointed at. The sandbox
 * seeds a demo epic the app itself links to, so a sandboxed run opens that one whenever it is there.
 * @riviere-role main
 */
export function epicDirectoriesIn(artifactsDirectory: string): readonly string[] {
  return readdirSync(artifactsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((earlier, later) => earlier.localeCompare(later))
}

/**
 * The handle the run stops a started process with, and the code it reports when that process stops.
 * Ctrl-C stops the run, stops the processes the run started and frees the port, and pnpm prints its
 * own lifecycle line and exit code because pnpm is the process the terminal interrupted. A child
 * killed by a signal reaches this process with no code of its own, and it is reported as the failure
 * it is, because a crash must not read as a stop that was asked for. A child that starts processes
 * of its own, Vite and the esbuild it runs, is spawned as the leader of its own group, so stopping
 * it is one signal to the group and nothing it started outlives the run.
 * @riviere-role main
 */
export function launchedProcessOf(
  child: ChildProcess,
  startsChildProcesses: boolean,
): LaunchedFactoryProcess {
  return {
    stop: () => {
      if (hasAlreadyStopped(child)) {
        return
      }
      const pid = child.pid
      if (pid !== undefined) {
        process.kill(startsChildProcesses ? -pid : pid, 'SIGTERM')
      }
    },
    whenStopped: (listener) => {
      child.on('exit', (exitCode) => listener(exitCode ?? 1))
    },
  }
}

/**
 * Whether a process the run started has already ended. Ctrl-C stops everything the run started, and
 * the stop of the BFF ends the run through the same handler, so one process is stopped twice: the
 * second stop must do nothing rather than signal a pid the system has already given away.
 */
function hasAlreadyStopped(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null
}

function agentCommandsOf(plan: FactoryFullPlan): readonly FactoryFullCommand[] {
  switch (plan.agent) {
    case 'pi':
      return [piAgentCommandOf(plan)]
    case 'connected':
      return []
  }
}

function buildWebAppOf(plan: FactoryFullPlan, runtime: FactoryFullRuntime): void {
  switch (plan.webAppDelivery) {
    case 'release':
      runtime.buildWebApp()
      return
    case 'source':
      return
  }
}

async function launchWebAppOf(
  plan: FactoryFullPlan,
  runtime: FactoryFullRuntime,
  bff: LaunchedFactoryProcess,
): Promise<LaunchedFactoryProcess | undefined> {
  const command = webAppCommandOf(plan)
  if (command === undefined) {
    return undefined
  }
  const webApp = runtime.launch(command)
  try {
    await runtime.waitUntilWebAppAnswers(webAppAddressOf(plan))
  } catch (error: unknown) {
    webApp.stop()
    bff.stop()
    throw error
  }
  return webApp
}

async function answersWithin(address: string, attempts: number): Promise<boolean> {
  if (await answers(address)) {
    return true
  }
  if (attempts <= 1) {
    return false
  }
  await pause(WEB_APP_ANSWER_INTERVAL)
  return answersWithin(address, attempts - 1)
}

async function answers(address: string): Promise<boolean> {
  try {
    const response = await fetch(address)
    return response.ok
  } catch {
    return false
  }
}

async function pause(milliseconds: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

function agentLinesOf(agent: FactoryAgentChoice): readonly string[] {
  switch (agent) {
    case 'pi':
      return ['Agent: pi, started by this run for testing.']
    case 'connected':
      return [
        'Agent: the agent you connect. You run `pnpm --silent agent-connect` beside this run.',
        `Agent skill: ${AGENT_SKILL_FILE}`,
      ]
  }
}

function dataLineOf(plan: FactoryFullPlan): string {
  switch (plan.data) {
    case 'sandbox':
      return `Data: ${plan.artifactsDirectory}, a seeded sandbox`
    case 'real':
      return `Data: ${plan.artifactsDirectory}, the real PRDs`
  }
}

function issuesLineOf(plan: FactoryFullPlan): string {
  switch (plan.issues) {
    case 'json':
      return `Issues: JSON in ${sandboxPathsIn(plan.sandboxDirectory).issuesFilePath}`
    case 'github':
      return 'Issues: GitHub, in this repository'
  }
}

function seedSandboxOf(plan: FactoryFullPlan, runtime: FactoryFullRuntime): void {
  switch (plan.data) {
    case 'sandbox':
      runtime.seedSandbox(plan.sandboxDirectory)
      return
    case 'real':
      return
  }
}

function epicToOpenOf(epicSlugs: readonly string[]): string | undefined {
  return epicSlugs.includes(DEMO_EPIC_SLUG) ? DEMO_EPIC_SLUG : epicSlugs[0]
}

function epicLineOf(plan: FactoryFullPlan, epicSlug: string | undefined): string {
  if (epicSlug === undefined) {
    return 'No epic yet: create one in the app.'
  }
  return `Epic to open: ${addressOf(plan)}epics/${epicSlug}`
}

/**
 * The one address the run names, and the one a person opens: the Vite that compiles the sources, or
 * the BFF that serves the bundle it holds. A run never names two ports, because only one of them
 * answers with the page.
 */
function addressOf(plan: FactoryFullPlan): string {
  switch (plan.webAppDelivery) {
    case 'source':
      return webAppAddressOf(plan)
    case 'release':
      return bffAddressOf(plan)
  }
}

function webAppAddressOf(plan: FactoryFullPlan): string {
  return `${webAppOriginOf(plan)}/`
}

function webAppOriginOf(plan: FactoryFullPlan): string {
  return `http://${LOOPBACK_HOST}:${String(plan.webPort)}`
}

function bffAddressOf(plan: FactoryFullPlan): string {
  return `${bffOriginOf(plan)}/`
}

function bffOriginOf(plan: FactoryFullPlan): string {
  return `http://${LOOPBACK_HOST}:${String(plan.port)}`
}

function trackerArgumentsOf(plan: FactoryFullPlan): readonly string[] {
  switch (plan.issues) {
    case 'json':
      return [
        '--issue-tracker',
        'fixture',
        '--issues-file',
        sandboxPathsIn(plan.sandboxDirectory).issuesFilePath,
      ]
    case 'github':
      return ['--issue-tracker', 'github']
  }
}

function telemetryArgumentsOf(plan: FactoryFullPlan): readonly string[] {
  switch (plan.data) {
    case 'sandbox':
      return ['--mastra-db', sandboxPathsIn(plan.sandboxDirectory).telemetryDatabasePath]
    case 'real':
      return []
  }
}

function factoryFullRuntime(): FactoryFullRuntime {
  return {
    buildWebApp: buildWebAppInBffMode,
    seedSandbox: seedSandboxForRun,
    epicSlugsIn: epicDirectoriesIn,
    launch: launchChildProcess,
    waitUntilWebAppAnswers: (address) => waitUntilWebAppAnswers(address, WEB_APP_ANSWER_ATTEMPTS),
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
      cwd: command.workingDirectory,
      env: { ...process.env, ...command.environment },
      stdio: 'inherit',
      detached: command.startsChildProcesses,
    }),
    command.startsChildProcesses,
  )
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
  runFactoryFull({
    argv: process.argv.slice(2),
    runtime: factoryFullRuntime(),
  }).catch(reportRunFailure)
}

function reportRunFailure(error: unknown): void {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
}
