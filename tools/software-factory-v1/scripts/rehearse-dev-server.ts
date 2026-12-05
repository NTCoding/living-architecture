import { spawn, type ChildProcess } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import type { RehearsalRun } from './rehearse-context'
import { ProcessExitWatch, sleep, stopProcessGroup, waitFor } from './rehearse-processes'

const LOOPBACK_HOST = '127.0.0.1'
const WEB_APP_MODE_VARIABLE = 'VITE_FACTORY_MODE'
const WEB_APP_BFF_MODE = 'bff'
const BFF_ORIGIN_VARIABLE = 'FACTORY_BFF_ORIGIN'
const VITE_ENTRYPOINT_PACKAGE = 'vite/package.json'
const VITE_ENTRYPOINT_FILE = 'bin/vite.js'
const ANSWER_TIME_BUDGET_MS = 120_000
const STOP_TIME_BUDGET_MS = 30_000

/**
 * The dev server a run serving the sources would start for itself, started by the rehearsal instead.
 * A run stops its dev server when its BFF stops, because a run whose child is gone stops itself, so
 * the only way a row can have the page still served while the API it reads is gone is for the
 * rehearsal to hold the dev server itself. It is the app's own Vite, compiling the copy's files and
 * proxying every `/api` call to the address it is pointed at.
 * @riviere-role external-client-service
 */
export class RehearsalDevServer {
  readonly #run: RehearsalRun
  readonly #port: number
  readonly #bffAddress: string
  #child: ChildProcess | undefined
  #exitWatch: ProcessExitWatch | undefined

  constructor(run: RehearsalRun, port: number, bffAddress: string) {
    this.#run = run
    this.#port = port
    this.#bffAddress = bffAddress
  }

  async start(): Promise<void> {
    const child = spawn(
      process.execPath,
      [viteEntrypointIn(this.#run.paths.factoryRoot), ...viteArgumentsFor(this.#port)],
      {
        cwd: path.join(this.#run.paths.factoryRoot, 'apps', 'web'),
        env: {
          ...process.env,
          [WEB_APP_MODE_VARIABLE]: WEB_APP_BFF_MODE,
          [BFF_ORIGIN_VARIABLE]: this.#bffAddress,
        },
        detached: true,
        stdio: ['ignore', 'ignore', 'pipe'],
      },
    )
    this.#child = child
    this.#exitWatch = new ProcessExitWatch(child)
    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => {
      appendFileSync(this.#stderrFile(), chunk)
    })
    await waitFor(
      async () => ((await this.#answers()) ? true : undefined),
      ANSWER_TIME_BUDGET_MS,
      `the dev server on ${String(this.#port)} to answer`,
    )
  }

  address(): string {
    return `http://${LOOPBACK_HOST}:${String(this.#port)}`
  }

  async stop(): Promise<void> {
    const child = this.#child
    const watch = this.#exitWatch
    if (child === undefined || watch === undefined) {
      return
    }
    stopProcessGroup(child)
    await Promise.race([watch.closed(), sleep(STOP_TIME_BUDGET_MS)])
  }

  #stderrFile(): string {
    return path.join(this.#run.paths.runDirectory, 'epic-page-dev-server-stderr.log')
  }

  async #answers(): Promise<boolean> {
    try {
      const response = await fetch(this.address())
      return response.ok
    } catch {
      return false
    }
  }
}

function viteArgumentsFor(port: number): readonly string[] {
  return ['--port', String(port), '--strictPort', '--host', LOOPBACK_HOST]
}

/**
 * The copy's own Vite rather than the rehearsal's, resolved the way the copy's run resolves it, so a
 * row drives the checkout it was handed and not the one the rehearsal happens to run from.
 */
function viteEntrypointIn(factoryRoot: string): string {
  const copyRequire = createRequire(path.join(factoryRoot, 'scripts', 'serve-factory.ts'))
  return path.join(path.dirname(copyRequire.resolve(VITE_ENTRYPOINT_PACKAGE)), VITE_ENTRYPOINT_FILE)
}
