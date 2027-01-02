import { execFile } from 'node:child_process'
import type { FinishedProcess, FinishedProcessCommand } from './finished-process-model'

const TIMEOUT_MILLISECONDS = 60_000

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Runs a process to its end and returns the lines that it printed. When it fails, the reason is its last line on stderr.
 */
export class FinishedProcessClient {
  run({ executablePath, args, environment }: FinishedProcessCommand): Promise<FinishedProcess> {
    return new Promise((resolve) => {
      execFile(
        executablePath,
        [...args],
        { env: environment, timeout: TIMEOUT_MILLISECONDS },
        (error, output, errorOutput) => {
          resolve(
            error === null
              ? { status: 'finished', lines: linesOf(output) }
              : { status: 'failed', reason: linesOf(errorOutput).at(-1) ?? error.message },
          )
        },
      )
    })
  }
}

function linesOf(text: string): readonly string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}
