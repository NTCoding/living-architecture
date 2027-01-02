import { spawn, spawnSync, type ChildProcess, type SpawnOptions } from 'node:child_process'
import { closeSync, openSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { RehearsalRefused } from './rehearse-options'

const COMMAND_TIME_BUDGET_MS = 600_000
const DEADLINE_TIME_BUDGET_MS = 45_000
const POLL_INTERVAL_MS = 100

/** @riviere-role external-client-service */
export interface ProcessExit {
  readonly exitCode: number | null
  readonly signal: NodeJS.Signals | null
}

/** @riviere-role external-client-service */
export interface CommandResult {
  readonly status: number | null
  readonly signal: NodeJS.Signals | null
  readonly stdout: string
  readonly stderr: string
  readonly elapsedMs: number
}

/** @riviere-role external-client-service */
export interface DeadlineCommandResult extends CommandResult {
  readonly killed: boolean
}

/**
 * Where a command runs. The directory is required rather than defaulted, because a command that ran in
 * the checkout the rehearsal was started from instead of the checkout it was handed would prove nothing
 * about the one it was handed.
 * @riviere-role external-client-service
 */
export interface CommandOptions {
  readonly cwd: string
  readonly env?: NodeJS.ProcessEnv
  readonly timeoutMs?: number
}

/**
 * A wait that ran out. It names what was waited for, because a rehearsal that times out has to say
 * which of its many waits it gave up on.
 * @riviere-role cli-error
 */
export class WaitedTooLong extends Error {
  constructor(timeoutMs: number, waited: string) {
    super(`timed out after ${String(timeoutMs)} ms waiting for ${waited}`)
    this.name = 'WaitedTooLong'
  }
}

/**
 * A page or a command that answered with something other than the JSON the rehearsal reads. It names
 * what answered and what came back, so the row that fails can be read without the run.
 * @riviere-role cli-error
 */
export class UnreadableAnswer extends Error {
  constructor(answeredBy: string, body: string) {
    super(`${answeredBy} answered with something that is not JSON: ${body.slice(0, 400)}`)
    this.name = 'UnreadableAnswer'
  }
}

/**
 * The exit of a child process, both as a promise for the code that waits on it and as the code that
 * has happened so far, which is what tells a rehearsal whether a process ended by itself.
 * @riviere-role external-client-service
 */
export class ProcessExitWatch {
  readonly #closed: Promise<ProcessExit>
  #exit: ProcessExit | undefined

  constructor(child: ChildProcess) {
    this.#closed = new Promise<ProcessExit>((resolve) => {
      child.on('exit', (exitCode, signal) => {
        const exit = { exitCode, signal }
        this.#exit = exit
        resolve(exit)
      })
    })
  }

  closed(): Promise<ProcessExit> {
    return this.#closed
  }

  soFar(): ProcessExit | undefined {
    return this.#exit
  }
}

/** @riviere-role external-client-service */
export function runCommand(
  command: string,
  args: readonly string[],
  options: CommandOptions,
): CommandResult {
  const startedAt = Date.now()
  const result = spawnSync(command, [...args], {
    cwd: options.cwd,
    env: options.env,
    encoding: 'utf8',
    timeout: options.timeoutMs ?? COMMAND_TIME_BUDGET_MS,
  })
  return {
    status: result.status,
    signal: result.signal,
    stdout: result.stdout,
    stderr: result.stderr,
    elapsedMs: Date.now() - startedAt,
  }
}

/**
 * A command with a deadline that ends it, so a rehearsal cannot wait forever on a step that hung. Its
 * output goes to two files rather than to pipes, because a detached child that writes more than a
 * pipe holds would block on a pipe nobody is draining.
 * @riviere-role external-client-service
 */
export async function runCommandWithDeadline(
  runDirectory: string,
  command: string,
  args: readonly string[],
  options: CommandOptions,
): Promise<DeadlineCommandResult> {
  const stamp = String(Date.now())
  const stdoutFile = path.join(runDirectory, `command-${stamp}-stdout.log`)
  const stderrFile = path.join(runDirectory, `command-${stamp}-stderr.log`)
  const stdoutDescriptor = openSync(stdoutFile, 'w')
  const stderrDescriptor = openSync(stderrFile, 'w')
  const startedAt = Date.now()
  const child = spawn(command, [...args], {
    cwd: options.cwd,
    env: options.env,
    detached: true,
    stdio: ['ignore', stdoutDescriptor, stderrDescriptor],
  })
  const killed = { soFar: false }
  const deadline = setTimeout(() => {
    killed.soFar = true
    stopProcessGroup(child)
  }, options.timeoutMs ?? DEADLINE_TIME_BUDGET_MS)
  const exit = await new ProcessExitWatch(child).closed()
  clearTimeout(deadline)
  closeSync(stdoutDescriptor)
  closeSync(stderrDescriptor)
  return {
    status: exit.exitCode,
    signal: exit.signal,
    killed: killed.soFar,
    stdout: readFileSync(stdoutFile, 'utf8'),
    stderr: readFileSync(stderrFile, 'utf8'),
    elapsedMs: Date.now() - startedAt,
  }
}

/**
 * Waits for something to become true, asking again until it is or the budget is gone. A wait that
 * gave up throws, so a row cannot pass on a step that never happened.
 * @riviere-role main
 */
export async function waitFor<Waited extends NonNullable<unknown>>(
  ask: () => Promise<Waited | undefined> | Waited | undefined,
  timeoutMs: number,
  waited: string,
): Promise<Waited> {
  const startedAt = Date.now()
  for (;;) {
    const answered = await ask()
    if (answered !== undefined) {
      return answered
    }
    if (Date.now() - startedAt >= timeoutMs) {
      throw new WaitedTooLong(timeoutMs, waited)
    }
    await sleep(POLL_INTERVAL_MS)
  }
}

/** @riviere-role main */
export async function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

/** @riviere-role external-client-model */
export interface HttpAnswer {
  readonly status: number
  readonly text: string
  readonly body: unknown
}

/** @riviere-role external-client-service */
export async function httpJson(url: string, init?: RequestInit): Promise<HttpAnswer> {
  const response = await fetch(url, init)
  const text = await response.text()
  if (text.length === 0) {
    return { status: response.status, text, body: undefined }
  }
  return { status: response.status, text, body: jsonIn(text, url) }
}

/** @riviere-role external-client-service */
export async function httpText(
  url: string,
): Promise<{ readonly status: number; readonly text: string }> {
  const response = await fetch(url)
  return { status: response.status, text: await response.text() }
}

/** @riviere-role external-client-service */
export function jsonIn(text: string, answeredBy: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new UnreadableAnswer(answeredBy, text)
  }
}

/** @riviere-role external-client-service */
export function portIsListening(port: number): boolean {
  const result = runCommand('lsof', ['-nP', `-iTCP:${String(port)}`, '-sTCP:LISTEN'], {
    cwd: '/',
  })
  return result.stdout.trim().length > 0
}

/** @riviere-role external-client-service */
export function stopProcessGroup(child: ChildProcess): void {
  const stopped = child.pid === undefined ? false : stopGroupOf(child.pid)
  if (!stopped) {
    child.kill('SIGKILL')
  }
}

function stopGroupOf(pid: number): boolean {
  try {
    process.kill(-pid, 'SIGKILL')
    return true
  } catch {
    return false
  }
}

/**
 * The pnpm that started this command, so the rehearsal runs the same package manager a person did.
 * @riviere-role external-client-service
 */
export function pnpmExecutableIn(
  environment: Readonly<Record<string, string | undefined>>,
): string {
  const pnpmScript = environment['npm_execpath']
  if (pnpmScript === undefined) {
    throw new RehearsalRefused(
      'run the rehearsal through `pnpm factory:rehearse` so it can find pnpm.',
    )
  }
  return pnpmScript
}

/** @riviere-role external-client-service */
export function spawnPnpm(
  args: readonly string[],
  options: SpawnOptions & { readonly cwd: string },
): ChildProcess {
  return spawn(process.execPath, [pnpmExecutableIn(process.env), ...args], options)
}

/** @riviere-role external-client-service */
export function runPnpm(args: readonly string[], options: CommandOptions): CommandResult {
  return runCommand(process.execPath, [pnpmExecutableIn(process.env), ...args], options)
}

/** @riviere-role external-client-service */
export function runWithDeadlinePnpm(
  runDirectory: string,
  args: readonly string[],
  options: CommandOptions,
): Promise<DeadlineCommandResult> {
  return runCommandWithDeadline(
    runDirectory,
    process.execPath,
    [pnpmExecutableIn(process.env), ...args],
    options,
  )
}
