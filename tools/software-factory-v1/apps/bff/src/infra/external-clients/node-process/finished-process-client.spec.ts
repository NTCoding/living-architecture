import { describe, expect, it } from 'vitest'
import { FinishedProcessClient } from './finished-process-client'

function resultOf(script: string, executablePath: string = process.execPath) {
  return new FinishedProcessClient().run({
    executablePath,
    args: ['-e', script],
    environment: { ...process.env, NODE_OPTIONS: '' },
  })
}

describe('FinishedProcessClient', () => {
  it('returns the lines that the process printed', async () => {
    expect(await resultOf("console.log('first\\n\\n  second')")).toStrictEqual({
      status: 'finished',
      lines: ['first', 'second'],
    })
  })

  it('returns the last line on stderr as the reason of a failure', async () => {
    const script = "console.error('warning\\nThere is no key.'); process.exitCode = 1"

    expect(await resultOf(script)).toStrictEqual({ status: 'failed', reason: 'There is no key.' })
  })

  it('explains that the program is missing', async () => {
    expect(await resultOf('', '/no/such/program')).toStrictEqual({
      status: 'failed',
      reason: 'spawn /no/such/program ENOENT',
    })
  })
})
