import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Adds one line for a run that ended or stopped to wait.
 *
 * @riviere-role external-client-service
 */
export function appendToRunLog(
  directory: string,
  outcome: {
    readonly workflowId: string
    readonly runId: string
    readonly status: string
    readonly message: string
  },
): void {
  mkdirSync(directory, { recursive: true })
  const { workflowId, runId, status } = outcome
  const message = outcome.message.replaceAll('\n', String.raw`\n`)
  appendFileSync(
    join(directory, 'runs.log'),
    `${new Date().toISOString()} ${workflowId} ${runId} ${status} ${message}\n`,
  )
}
