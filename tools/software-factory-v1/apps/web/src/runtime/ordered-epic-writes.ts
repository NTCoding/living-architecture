import { isConflictStatus, readFailure } from './http-factory-parsers'

const EPIC_CHANGED_CODE = 'epic-changed'
const SEND_ATTEMPTS = 5
const CLASH_PAUSE_MS = 60

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

async function anotherWriteLandedFirst(response: Response): Promise<boolean> {
  if (!isConflictStatus(response.status)) {
    return false
  }
  const failure = await readFailure(response.clone())
  return failure.code === EPIC_CHANGED_CODE
}

async function sendWithAttempts(send: () => Promise<Response>, attempt: number): Promise<Response> {
  const response = await send()
  if (attempt >= SEND_ATTEMPTS || !(await anotherWriteLandedFirst(response))) {
    return response
  }
  await pause(CLASH_PAUSE_MS * attempt)
  return sendWithAttempts(send, attempt + 1)
}

/**
 * @riviere-role ui-client
 * Sends the writes of one page one at a time, so an autosave never clashes with a comment of the
 * same person. The agent can still write to the epic at the same moment. The factory then applies
 * one change and refuses the other whole, so sending the refused one again loses nothing. A
 * document somebody else edited is refused for its own reason and is never sent twice.
 */
export class OrderedEpicWrites {
  private lastWrite: Promise<unknown> = Promise.resolve()

  send(write: () => Promise<Response>): Promise<Response> {
    const answer = this.lastWrite.then(() => sendWithAttempts(write, 1))
    this.lastWrite = answer.catch(() => undefined)
    return answer
  }
}
