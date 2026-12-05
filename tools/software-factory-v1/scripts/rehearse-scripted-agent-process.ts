import { appendFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { RehearsalRun } from './rehearse-context'
import { ProcessExitWatch, sleep, spawnPnpm, type ProcessExit } from './rehearse-processes'

const requireFromHere = createRequire(import.meta.url)
const SCRIPTS_DIRECTORY = path.dirname(fileURLToPath(import.meta.url))
const AGENT_STOP_TIME_BUDGET_MS = 20_000

/**
 * The scripted agent a main run keeps alive beside it, so every stage it walks is answered by an agent
 * running the same command a person's agent runs. Its stderr goes to the run directory, and it is
 * stopped whether the rows passed or not.
 * @riviere-role external-client-service
 */
export class ScriptedAgentProcess {
  readonly #run: RehearsalRun
  #child: ReturnType<typeof spawnPnpm> | undefined

  constructor(run: RehearsalRun) {
    this.#run = run
  }

  start(): void {
    const child = spawnPnpm(
      [
        tsxCliPath(),
        path.join(SCRIPTS_DIRECTORY, 'rehearse-agent.ts'),
        '--repo',
        this.#run.paths.copyDirectory,
        '--artifacts-dir',
        this.#run.paths.mainArtifacts,
        '--events',
        this.#run.paths.eventsFile,
        '--stop-file',
        this.#run.paths.agentStopFile,
        '--pause-file',
        this.#run.paths.agentPauseFile,
      ],
      { cwd: SCRIPTS_DIRECTORY, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    this.#child = child
    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => {
      appendFileSync(path.join(this.#run.paths.runDirectory, 'agent-stderr.log'), chunk)
    })
  }

  async stop(): Promise<void> {
    const child = this.#child
    if (child === undefined) {
      return
    }
    writeFileSync(this.#run.paths.agentStopFile, 'stop')
    await Promise.race([new ProcessExitWatch(child).closed(), sleepForAgentStop()])
    stopAgentGroup(child)
  }
}

function sleepForAgentStop(): Promise<ProcessExit | undefined> {
  return sleep(AGENT_STOP_TIME_BUDGET_MS).then(() => undefined)
}

function stopAgentGroup(child: NonNullable<ReturnType<typeof spawnPnpm>>): void {
  if (child.pid === undefined) {
    child.kill('SIGKILL')
    return
  }
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
  }
}

function tsxCliPath(): string {
  return path.join(path.dirname(requireFromHere.resolve('tsx/package.json')), 'dist', 'cli.mjs')
}
