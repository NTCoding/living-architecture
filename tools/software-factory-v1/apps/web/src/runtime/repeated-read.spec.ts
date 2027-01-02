import { describe, expect, it, vi } from 'vitest'
import { RepeatedRead } from './repeated-read'

function heldReads() {
  const waiting: (() => void)[] = []
  const readOnce = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        waiting.push(resolve)
      }),
  )
  return {
    readOnce,
    endRead: async () => {
      waiting.shift()?.()
      await vi.waitFor(() => Promise.resolve())
    },
  }
}

describe('RepeatedRead.readAgain', () => {
  it('reads once more after 3 changes during a read', async () => {
    const { readOnce, endRead } = heldReads()
    const repeatedRead = new RepeatedRead(readOnce)
    const ended = repeatedRead.readAgain()
    await repeatedRead.readAgain()
    await repeatedRead.readAgain()
    await repeatedRead.readAgain()

    await endRead()
    await endRead()
    await ended

    expect(readOnce).toHaveBeenCalledTimes(2)
  })

  it('waits for the running read before it reads again', async () => {
    const { readOnce } = heldReads()
    const repeatedRead = new RepeatedRead(readOnce)
    void repeatedRead.readAgain()

    await repeatedRead.readAgain()

    expect(readOnce).toHaveBeenCalledTimes(1)
  })

  it('reads again after a change that comes once the last read has ended', async () => {
    const readOnce = vi.fn(() => Promise.resolve())
    const repeatedRead = new RepeatedRead(readOnce)
    await repeatedRead.readAgain()

    await repeatedRead.readAgain()

    expect(readOnce).toHaveBeenCalledTimes(2)
  })
})

describe('RepeatedRead.stop', () => {
  it('leaves out the read that a change asked for', async () => {
    const { readOnce, endRead } = heldReads()
    const repeatedRead = new RepeatedRead(readOnce)
    const ended = repeatedRead.readAgain()
    await repeatedRead.readAgain()

    repeatedRead.stop()
    await endRead()
    await ended

    expect(readOnce).toHaveBeenCalledTimes(1)
  })
})
