import { spawn, type ChildProcess } from 'node:child_process'
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { DetachedProcessCommand, DetachedProcessStart } from './detached-process-model'

const LOOK_EVERY_MILLISECONDS = 100
const DEFAULT_TIMEOUT_MILLISECONDS = 120_000

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Starts a process that keeps working after this one stops. The process counts as started once it prints a line, and as refused when it stops before that. Its last line on stderr is then the reason. Each start writes to its own logs, so the line of an earlier process never counts for a later one.
 */
export class DetachedProcessClient {
  constructor(private readonly timeoutMilliseconds: number = DEFAULT_TIMEOUT_MILLISECONDS) {}

  start(command: DetachedProcessCommand): Promise<DetachedProcessStart> {
    mkdirSync(command.logDirectory, { recursive: true })
    const startDirectory = mkdtempSync(path.join(command.logDirectory, `${command.logName}-`))
    const outputPath = path.join(startDirectory, 'out.log')
    const errorPath = path.join(startDirectory, 'err.log')
    const files = [openSync(outputPath, 'w'), openSync(errorPath, 'w')]
    const child = spawn(command.executablePath, [...command.args], {
      detached: true,
      stdio: ['ignore', ...files],
      env: command.environment,
    })
    files.forEach((file) => {
      closeSync(file)
    })
    child.unref()
    return new Promise((resolve) => {
      const settle = (start: DetachedProcessStart): void => {
        clearInterval(look)
        clearTimeout(timeout)
        child.off('exit', settleOnExit)
        resolve(start)
      }
      const settleOnExit = (exitCode: number | null): void => {
        settle(
          command.successfulExitCodes.some((successful) => successful === exitCode)
            ? { status: 'started' }
            : { status: 'refused', reason: lastLineOf(errorPath) ?? exitReason(exitCode) },
        )
      }
      const look = setInterval(() => {
        if (readFileSync(outputPath, 'utf8').includes('\n')) {
          settle({ status: 'started' })
        }
      }, LOOK_EVERY_MILLISECONDS)
      const timeout = setTimeout(() => {
        stopGroup(child)
        settle({
          status: 'refused',
          reason: `The command printed nothing for ${String(this.timeoutMilliseconds / 1000)} seconds, so it was stopped.`,
        })
      }, this.timeoutMilliseconds)
      child.once('error', (error) => {
        settle({ status: 'refused', reason: error.message })
      })
      child.once('exit', settleOnExit)
    })
  }
}

/** A detached process leads its own group, so this also stops the processes that it started. */
function stopGroup(child: ChildProcess): void {
  if (child.pid !== undefined) {
    process.kill(-child.pid)
  }
}

function lastLineOf(filePath: string): string | undefined {
  return readFileSync(filePath, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .findLast((line) => line !== '')
}

function exitReason(exitCode: number | null): string {
  return exitCode === null
    ? 'The command was stopped before it printed anything.'
    : `The command stopped with exit code ${String(exitCode)} and gave no reason.`
}
