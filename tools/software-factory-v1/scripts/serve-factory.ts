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
import { SANDBOX_FLAG, sandboxPathsIn } from './seed-sandbox'

const requireFromHere = createRequire(import.meta.url)

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const REPOSITORY_ROOT = path.resolve(FACTORY_ROOT, '../..')
const BFF_ENTRYPOINT = path.join(FACTORY_ROOT, 'apps', 'bff', 'src', 'shell', 'main.ts')
const AGENT_ENTRYPOINT = path.join(FACTORY_ROOT, 'scripts', 'mock-agent.ts')
const SEED_ENTRYPOINT = path.join(FACTORY_ROOT, 'scripts', 'seed-sandbox.ts')
const AGENT_SKILL_FILE = path.join(FACTORY_ROOT, 'skills', 'connect-to-factory', 'SKILL.md')
const WEB_APP_PROJECT = '@software-factory/web'
const LOOPBACK_HOST = '127.0.0.1'
const NODE_SOURCE_CONDITION = '--conditions=@living-architecture/source'
const WEB_APP_MODE_VARIABLE = 'VITE_FACTORY_MODE'
const WEB_APP_BFF_MODE = 'bff'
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

/** @riviere-role main */
export interface FactoryFullCommand {
  readonly entrypoint: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string>>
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
 * One run of the whole factory: the web app built for the BFF, the BFF, the testing agent when the
 * run starts one, and all of them stopped together. Everything it touches outside this process is a
 * runtime, so a test can follow a run without starting one.
 * @riviere-role main
 */
export function runFactoryFull(run: FactoryFullRun): void {
  const plan = factoryFullPlanOf(run)
  seedSandboxOf(plan, run.runtime)
  run.runtime.buildWebApp()
  const server = run.runtime.launch(bffCommandOf(plan))
  const agents = agentCommandsOf(plan).map((command) => run.runtime.launch(command))
  const stopAll = (): void => {
    agents.forEach((agent) => agent.stop())
    server.stop()
  }
  run.runtime.onInterrupt(stopAll)
  server.whenStopped((exitCode) => {
    stopAll()
    run.runtime.finishWith(exitCode)
  })
  run.runtime.tell(announcementOf(plan, run.runtime.epicSlugsIn(plan.artifactsDirectory)))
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
 * The handle the run stops a started process with, and the code it reports when that process stops
 * on its own. A process killed by a signal reports no code of its own, and a stop was asked for, by
 * the run or by the terminal that interrupted it, so an interrupted run ends cleanly instead of
 * reporting a failure the person cannot act on.
 * @riviere-role main
 */
export function launchedProcessOf(child: ChildProcess): LaunchedFactoryProcess {
  return {
    stop: () => {
      child.kill()
    },
    whenStopped: (listener) => {
      child.on('exit', (exitCode, signal) => listener(codeOfStop(exitCode, signal)))
    },
  }
}

function codeOfStop(exitCode: number | null, signal: NodeJS.Signals | null): number {
  if (signal !== null) {
    return 0
  }
  return exitCode ?? 1
}

function agentCommandsOf(plan: FactoryFullPlan): readonly FactoryFullCommand[] {
  switch (plan.agent) {
    case 'pi':
      return [piAgentCommandOf(plan)]
    case 'connected':
      return []
  }
}

function agentLinesOf(agent: FactoryAgentChoice): readonly string[] {
  switch (agent) {
    case 'pi':
      return ['Agent: pi, started by this run for testing.']
    case 'connected':
      return [
        'Agent: the agent you connect. You run `pnpm agent-connect` beside this run.',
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

function addressOf(plan: FactoryFullPlan): string {
  return `http://${LOOPBACK_HOST}:${String(plan.port)}/`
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
      runtime: factoryFullRuntime(),
    })
  } catch (error: unknown) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
