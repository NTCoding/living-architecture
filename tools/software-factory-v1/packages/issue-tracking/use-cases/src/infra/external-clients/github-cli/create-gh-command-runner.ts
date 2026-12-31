import type { ExecFileException } from 'node:child_process'
import { execFile } from 'node:child_process'
import type { GitHubCommandOutput, GitHubCommandRunner } from './github-cli-model'

const DEFAULT_MAXIMUM_OUTPUT_BYTES = 10 * 1024 * 1024
const DEFAULT_TIMEOUT_MILLISECONDS = 30_000

/** @riviere-role external-client-model */
export interface GhCommandRunnerOptions {
  readonly executablePath?: string | undefined
  readonly maximumOutputBytes?: number | undefined
  readonly timeoutMilliseconds?: number | undefined
}

/** @riviere-role external-client-service */
export function createGhCommandRunner(options: GhCommandRunnerOptions = {}): GitHubCommandRunner {
  const executablePath = options.executablePath ?? 'gh'
  const maximumOutputBytes = options.maximumOutputBytes ?? DEFAULT_MAXIMUM_OUTPUT_BYTES
  const timeoutMilliseconds = options.timeoutMilliseconds ?? DEFAULT_TIMEOUT_MILLISECONDS

  return {
    runGhCommand(args: readonly string[], input?: string): Promise<GitHubCommandOutput> {
      return new Promise((resolve) => {
        const command = execFile(
          executablePath,
          [...args],
          { maxBuffer: maximumOutputBytes, timeout: timeoutMilliseconds },
          (error, stdout, stderr) => {
            resolve(toCommandOutput(error, stdout, stderr))
          },
        )
        command.stdin?.on('error', () => undefined)
        command.stdin?.end(input)
      })
    },
  }
}

function toCommandOutput(
  error: ExecFileException | null,
  stdout: string,
  stderr: string,
): GitHubCommandOutput {
  if (error === null) {
    return { exitCode: 0, stdout, stderr }
  }
  const exitCode = typeof error.code === 'number' ? error.code : 1
  return { exitCode, stdout, stderr: stderr === '' ? error.message : stderr }
}
