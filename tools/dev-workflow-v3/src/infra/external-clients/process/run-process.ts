import { execFile } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'

const execFileAsync = promisify(execFile)

/** The diff of a large pull request has to fit, because the factory decides afterwards how to show it. */
const LARGEST_OUTPUT_IN_BYTES = 256 * 1024 * 1024

const LINES_TO_SHOW = 40

/** What Node adds to the error of a process that ran. The code is null when it was killed. */
const failedProcessSchema = z.object({
  code: z.number().nullable(),
  stdout: z.string(),
  stderr: z.string(),
})

/** @riviere-role external-client-model */
export interface ProcessRequest {
  readonly command: string
  readonly arguments: readonly string[]
  readonly workingDirectory: string
}

/** @riviere-role external-client-model */
export interface ProcessOutput {
  readonly stdout: string
  readonly stderr: string
  readonly exitCode: number
}

/**
 * Runs a process to its end. A failed process hands back the last lines of its output and saves
 * the whole output in `.factory/logs` below its working directory.
 *
 * @riviere-role external-client-service
 */
export async function runProcess(request: ProcessRequest): Promise<ProcessOutput> {
  try {
    const { stdout, stderr } = await execFileAsync(request.command, [...request.arguments], {
      cwd: request.workingDirectory,
      maxBuffer: LARGEST_OUTPUT_IN_BYTES,
    })
    return { stdout, stderr, exitCode: 0 }
  } catch (error) {
    const failed = failedProcessSchema.safeParse(error)
    if (!failed.success) {
      return { stdout: '', stderr: `The command didn't run. ${String(error)}`, exitCode: 1 }
    }
    const { code, stdout, stderr } = failed.data
    const logPath = saveLog(request, stdout, stderr)
    return {
      stdout: lastLinesOf(stdout),
      stderr: `${lastLinesOf(stderr)}\nFull log: ${logPath}`,
      exitCode: code ?? 1,
    }
  }
}

function saveLog(request: ProcessRequest, stdout: string, stderr: string): string {
  const directory = join(request.workingDirectory, '.factory', 'logs')
  mkdirSync(directory, { recursive: true })
  const path = join(directory, `${String(Date.now())}-${request.command}.log`)
  writeFileSync(
    path,
    [`$ ${request.command} ${request.arguments.join(' ')}`, '', stdout, '', stderr].join('\n'),
  )
  return path
}

function lastLinesOf(output: string): string {
  return output.trimEnd().split('\n').slice(-LINES_TO_SHOW).join('\n')
}
