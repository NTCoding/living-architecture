import { spawn } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { launchedProcessOf } from './serve-factory'

function stoppedCodeOf(launched: {
  readonly whenStopped: (listener: (exitCode: number) => void) => void
}): Promise<number> {
  return new Promise<number>((resolve) => {
    launched.whenStopped(resolve)
  })
}

describe('launchedProcessOf', () => {
  it.each([0, 4])('reports code %i when the process exits with that code', async (exitCode) => {
    const launched = launchedProcessOf(
      spawn(process.execPath, ['-e', `process.exit(${String(exitCode)})`]),
      false,
    )

    expect(await stoppedCodeOf(launched)).toBe(exitCode)
  })

  it('reports code 1 when it stops a process that is still running', async () => {
    const launched = launchedProcessOf(
      spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 20000)']),
      false,
    )
    const reported = stoppedCodeOf(launched)
    launched.stop()
    expect(await reported).toBe(1)
  })

  it('reports code 1 when it stops a process that leads its own process group', async () => {
    const launched = launchedProcessOf(
      spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 20000)'], { detached: true }),
      true,
    )
    const reported = stoppedCodeOf(launched)
    launched.stop()
    expect(await reported).toBe(1)
  })

  it('does not throw when it stops a process that has already exited', async () => {
    const launched = launchedProcessOf(spawn(process.execPath, ['-e', 'process.exit(0)']), false)
    await stoppedCodeOf(launched)

    expect(() => {
      launched.stop()
    }).not.toThrow()
  })
})
