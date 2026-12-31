import { setTimeout as wait } from 'node:timers/promises'

/**
 * Does some work and reads its progress in the meantime. Shows every two readings that follow
 * each other. The last reading is from after the work ended.
 *
 * @riviere-role external-client-service
 */
export async function watchWhile<Reading, Result>(
  work: () => Promise<Result>,
  watch: {
    readonly read: () => Promise<Reading>
    readonly show: (before: Reading, now: Reading) => void
    readonly everyMs: number
  },
): Promise<Result> {
  const finished = new AbortController()
  const latest = { reading: await watch.read() }
  const showLatest = async (): Promise<void> => {
    try {
      const now = await watch.read()
      watch.show(latest.reading, now)
      latest.reading = now
    } catch {
      // A reading that fails must not end the work. The next reading shows what this one missed.
    }
  }
  const watching = repeatUntil(finished.signal, watch.everyMs, showLatest)
  try {
    return await work()
  } finally {
    finished.abort()
    await watching
    await showLatest()
  }
}

async function repeatUntil(
  finished: AbortSignal,
  everyMs: number,
  action: () => Promise<void>,
): Promise<void> {
  while (await isStillGoingAfter(everyMs, finished)) await action()
}

async function isStillGoingAfter(milliseconds: number, finished: AbortSignal): Promise<boolean> {
  try {
    return await wait(milliseconds, true, { signal: finished })
  } catch {
    // The wait only rejects because the work finished in the meantime.
    return false
  }
}
