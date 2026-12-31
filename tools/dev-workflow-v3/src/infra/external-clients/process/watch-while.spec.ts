import { describe, expect, it, vi } from 'vitest'
import { watchWhile } from './watch-while'

class WorkBroke extends Error {}

/** Reads 1, 2, 3 and so on. */
function counter() {
  const count = { value: 0 }
  return async () => {
    count.value += 1
    return count.value
  }
}

describe('watchWhile', () => {
  it('returns the result of the work', async () => {
    const result = await watchWhile(async () => 'done', {
      read: counter(),
      show: () => undefined,
      everyMs: 1,
    })

    expect(result).toBe('done')
  })

  it('shows what changed during the work once it ends', async () => {
    const show = vi.fn<(before: number, now: number) => void>()

    await watchWhile(async () => 'done', { read: counter(), show, everyMs: 60_000 })

    expect(show.mock.calls).toStrictEqual([[1, 2]])
  })

  it('shows progress while the work is still going', async () => {
    const show = vi.fn<(before: number, now: number) => void>()

    await watchWhile(async () => await vi.waitUntil(() => show.mock.calls.length >= 2), {
      read: counter(),
      show,
      everyMs: 1,
    })

    expect(show.mock.calls.slice(0, 2)).toStrictEqual([
      [1, 2],
      [2, 3],
    ])
  })

  it('keeps working when a reading fails', async () => {
    const readings = [async () => 1, async () => await Promise.reject(new WorkBroke())]

    const result = await watchWhile(async () => 'done', {
      read: async () => await readings.shift()?.(),
      show: () => undefined,
      everyMs: 60_000,
    })

    expect(result).toBe('done')
  })

  it('shows the progress up to the moment the work broke', async () => {
    const show = vi.fn<(before: number, now: number) => void>()
    const work = async () => {
      throw new WorkBroke()
    }

    await watchWhile(work, { read: counter(), show, everyMs: 60_000 }).catch(() => undefined)

    expect(show).toHaveBeenCalledTimes(1)
  })

  it('passes the failure of the work on', async () => {
    const work = async () => {
      throw new WorkBroke('The tests are red.')
    }

    await expect(
      watchWhile(work, { read: counter(), show: () => undefined, everyMs: 60_000 }),
    ).rejects.toThrow('The tests are red.')
  })
})
