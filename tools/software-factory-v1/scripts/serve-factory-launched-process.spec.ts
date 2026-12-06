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
  it('reports the code a process stopped with on its own', async () => {
    const launched = launchedProcessOf(spawn(process.execPath, ['-e', 'process.exit(4)']), false)
    expect(await stoppedCodeOf(launched)).toBe(4)
  })

  it('stops a process that is still running, and reports it as a failure', async () => {
    const launched = launchedProcessOf(
      spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 20000)']),
      false,
    )
    const reported = stoppedCodeOf(launched)
    launched.stop()
    expect(await reported).toBe(1)
  })

  it('stops a child that leads its own process group, and reports it as a failure', async () => {
    const launched = launchedProcessOf(
      spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 20000)'], { detached: true }),
      true,
    )
    const reported = stoppedCodeOf(launched)
    launched.stop()
    expect(await reported).toBe(1)
  })

  it('does nothing when the process it stops has already stopped', async () => {
    const launched = launchedProcessOf(spawn(process.execPath, ['-e', 'process.exit(0)']), false)
    expect(await stoppedCodeOf(launched)).toBe(0)

    expect(() => {
      launched.stop()
    }).not.toThrow()
  })
})
