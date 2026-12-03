import type { FactoryChangeWatcher } from './factory-change-watcher'

/** @riviere-role external-client-model */
export type AgentWaitOutcome<T> =
  | { readonly status: 'work-available'; readonly items: readonly T[] }
  | { readonly status: 'timeout'; readonly items: readonly [] }
  | { readonly status: 'aborted'; readonly items: readonly [] }

/** @riviere-role external-client-model */
export type AgentWaitTimeoutParse =
  | { readonly valid: true; readonly value: number | undefined }
  | { readonly valid: false; readonly message: string }

/** @riviere-role external-client-service */
export function parseAgentWaitTimeoutMs(raw: string | undefined): AgentWaitTimeoutParse {
  if (raw === undefined || raw === '') {
    return { valid: true, value: undefined }
  }
  const parsed = Number.parseInt(raw, 10)
  if (!/^\d+$/u.test(raw) || parsed <= 0) {
    return { valid: false, message: 'timeoutMs must be a positive whole number.' }
  }
  return { valid: true, value: parsed }
}

/** @riviere-role external-client-service */
export function normalizeAgentWaitEpicFilter(raw: string | undefined): string | undefined {
  if (raw === undefined || raw.trim() === '') {
    return undefined
  }
  return raw.trim()
}

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Waits on the BFF planning watcher for pending work until work arrives, the request aborts, or the optional timeout expires.
 */
export async function waitForPendingAgentWork<T>(input: {
  readonly readPendingWork: () => Promise<readonly T[]>
  readonly watcher: FactoryChangeWatcher
  readonly timeoutMs: number | undefined
  readonly signal: AbortSignal
}): Promise<AgentWaitOutcome<T>> {
  const initial = await input.readPendingWork()
  if (initial.length > 0) {
    return { status: 'work-available', items: initial }
  }
  if (input.signal.aborted) {
    return { status: 'aborted', items: [] }
  }

  return new Promise((resolve, reject) => {
    const state: {
      settled: boolean
      checking: boolean
      recheckRequested: boolean
      timer: ReturnType<typeof setTimeout> | undefined
    } = { settled: false, checking: false, recheckRequested: false, timer: undefined }

    const cleanup = (): void => {
      unsubscribe()
      input.signal.removeEventListener('abort', onAbort)
      if (state.timer !== undefined) {
        clearTimeout(state.timer)
      }
    }

    const finish = (outcome: AgentWaitOutcome<T>): void => {
      if (state.settled) {
        return
      }
      state.settled = true
      cleanup()
      resolve(outcome)
    }

    const fail = (error: unknown): void => {
      if (state.settled) {
        return
      }
      state.settled = true
      cleanup()
      reject(error)
    }

    const check = async (): Promise<void> => {
      if (state.settled) {
        return
      }
      if (state.checking) {
        state.recheckRequested = true
        return
      }
      state.checking = true
      try {
        const items = await input.readPendingWork()
        if (items.length > 0) {
          finish({ status: 'work-available', items })
          return
        }
      } catch (error) {
        fail(error)
        return
      } finally {
        state.checking = false
      }
      if (state.recheckRequested && !state.settled) {
        state.recheckRequested = false
        void check()
      }
    }

    const onAbort = (): void => {
      finish({ status: 'aborted', items: [] })
    }

    const unsubscribe = input.watcher.subscribe((change) => {
      if (change === 'planning-changed') {
        void check()
      }
    })
    input.signal.addEventListener('abort', onAbort, { once: true })
    if (input.timeoutMs !== undefined) {
      state.timer = setTimeout(() => {
        finish({ status: 'timeout', items: [] })
      }, input.timeoutMs)
    }
    void check()
  })
}
