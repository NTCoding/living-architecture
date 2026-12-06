import { appendFileSync } from 'node:fs'
import path from 'node:path'
import {
  ProcessExitWatch,
  sleep,
  spawnPnpm,
  stopProcessGroup,
  waitFor,
  type ProcessExit,
} from './rehearse-processes'

const UP_TIME_BUDGET_MS = 300_000
const ANSWER_TIME_BUDGET_MS = 120_000
const STOP_TIME_BUDGET_MS = 30_000
const ADDRESS_MARKER = 'The factory is up at '

/**
 * How a run of the factory is started: the name its log carries, the port it is told to listen on,
 * the arguments a person would type, and the checkout it runs from.
 * @riviere-role external-client-model
 */
export interface FactoryRunPlan {
  readonly name: string
  readonly port: number
  readonly args: readonly string[]
  readonly copyDirectory: string
  readonly runDirectory: string
}

/**
 * A row asked a run that was never started for its output, which can only be a mistake in the
 * rehearsal rather than a fault in the factory.
 * @riviere-role cli-error
 */
export class FactoryRunNotStarted extends Error {
  constructor() {
    super('the run was never started')
    this.name = 'FactoryRunNotStarted'
  }
}

/**
 * One run of the factory, started the way a person starts it and stopped the way a person stops it. A
 * rehearsal that started the app in its own process would prove nothing about the command a person
 * types, so every row drives this instead. Its stderr is written to the run directory as it arrives,
 * so a run that died can be read afterwards.
 * @riviere-role external-client-service
 */
export class FactoryRun {
  readonly #plan: FactoryRunPlan
  #announced = ''
  #failed = ''
  #child: ReturnType<typeof spawnPnpm> | undefined
  #exitWatch: ProcessExitWatch | undefined

  constructor(plan: FactoryRunPlan) {
    this.#plan = plan
  }

  async start(): Promise<void> {
    const child = spawnPnpm(['--silent', 'factory:full', ...this.#plan.args], {
      cwd: this.#plan.copyDirectory,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    this.#child = child
    this.#exitWatch = new ProcessExitWatch(child)
    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      this.#announced += chunk
    })
    child.stderr?.on('data', (chunk: string) => {
      this.#failed += chunk
      appendFileSync(path.join(this.#plan.runDirectory, `${this.#plan.name}-stderr.log`), chunk)
    })
  }

  announced(): string {
    return this.#announced
  }

  failed(): string {
    return this.#failed
  }

  exitSoFar(): ProcessExit | undefined {
    return this.#watchedExit().soFar()
  }

  addressLine(): string | undefined {
    const line = this.#announced
      .split('\n')
      .find((candidate) => candidate.startsWith(ADDRESS_MARKER))
    return line === undefined ? undefined : line.trim()
  }

  async waitUntilUp(timeoutMs: number = UP_TIME_BUDGET_MS): Promise<string> {
    return waitFor(
      () => this.addressLine(),
      timeoutMs,
      `${this.#plan.name} to announce its address`,
    )
  }

  async answers(pathname: string): Promise<void> {
    await waitFor(
      async () => {
        try {
          const response = await fetch(`${this.baseUrl()}${pathname}`)
          return response.ok ? true : undefined
        } catch {
          return undefined
        }
      },
      ANSWER_TIME_BUDGET_MS,
      `${this.#plan.name} to answer ${pathname}`,
    )
  }

  baseUrl(): string {
    return `http://127.0.0.1:${String(this.#plan.port)}`
  }

  /**
   * The Ctrl-C a person sends: the signal goes to the command they typed, and if the run does not end
   * on it the group it started is killed so nothing is left listening.
   */
  async interrupt(): Promise<ProcessExit> {
    const child = this.#child
    if (child === undefined) {
      throw new FactoryRunNotStarted()
    }
    child.kill('SIGINT')
    const exit = await Promise.race([this.#watchedExit().closed(), sleepForGivingUp()])
    if (exit !== undefined) {
      return exit
    }
    stopProcessGroup(child)
    return { exitCode: null, signal: 'SIGKILL' }
  }

  #watchedExit(): ProcessExitWatch {
    const watch = this.#exitWatch
    if (watch === undefined) {
      throw new FactoryRunNotStarted()
    }
    return watch
  }
}

async function sleepForGivingUp(): Promise<ProcessExit | undefined> {
  await sleep(STOP_TIME_BUDGET_MS)
  return undefined
}
