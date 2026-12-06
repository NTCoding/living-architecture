import { FactoryHttpError, FactoryUnreachableError } from '../../runtime/http-factory-parsers'
import { StalePageError } from '../../runtime/stale-page-reload'

const SERVER_ERROR_STATUS = 500
const READ_ATTEMPTS = 4
const READ_PAUSE_MS = 750

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

function theFactoryCouldNotAnswer(error: unknown): boolean {
  if (error instanceof StalePageError) {
    return true
  }
  if (error instanceof FactoryUnreachableError) {
    return true
  }
  if (error instanceof FactoryHttpError) {
    return error.status >= SERVER_ERROR_STATUS
  }
  return false
}

async function readWithAttempts<T>(read: () => Promise<T>, attempt: number): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (attempt >= READ_ATTEMPTS || !theFactoryCouldNotAnswer(error)) {
      throw error
    }
    await pause(READ_PAUSE_MS)
    return readWithAttempts(read, attempt + 1)
  }
}

/**
 * @riviere-role ui-state-hook
 * A factory that has just restarted, or that is busy, answers nothing for a moment and then
 * answers everything. Only a factory that stays silent for every attempt is a failure to report.
 */
export async function readEpicWorkspaceWithRetries<T>(read: () => Promise<T>): Promise<T> {
  return readWithAttempts(read, 1)
}

/** @riviere-role ui-state-hook */
export function describeEpicWorkspaceReadFailure(error: unknown): string {
  if (error instanceof StalePageError) {
    return error.message
  }
  if (!(error instanceof Error)) {
    return `The factory did not answer the epic workspace after ${String(READ_ATTEMPTS)} tries.`
  }
  return `The factory did not answer the epic workspace after ${String(READ_ATTEMPTS)} tries. Last failure: ${error.message}`
}
