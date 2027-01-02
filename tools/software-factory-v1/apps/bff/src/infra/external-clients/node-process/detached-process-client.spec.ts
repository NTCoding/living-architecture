import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it, onTestFinished } from 'vitest'
import { DetachedProcessClient } from './detached-process-client'
import type { DetachedProcessCommand } from './detached-process-model'

function commandRunning(script: string): DetachedProcessCommand {
  const logDirectory = mkdtempSync(path.join(tmpdir(), 'detached-process-'))
  onTestFinished(() => {
    rmSync(logDirectory, { recursive: true, force: true })
  })
  return {
    executablePath: process.execPath,
    args: ['-e', script],
    environment: { ...process.env, NODE_OPTIONS: '' },
    logDirectory,
    logName: 'command',
    successfulExitCodes: [0, 3],
  }
}

describe('DetachedProcessClient', () => {
  it('reports a process as started once it prints a line', async () => {
    const command = commandRunning("console.log('works'); setTimeout(() => {}, 1000)")

    expect(await new DetachedProcessClient().start(command)).toStrictEqual({ status: 'started' })
  })

  it('writes what the process prints to a log of that start', async () => {
    const command = commandRunning("console.log('works')")

    await new DetachedProcessClient().start(command)

    const [startDirectory] = readdirSync(command.logDirectory)
    expect(
      readFileSync(path.join(command.logDirectory, String(startDirectory), 'out.log'), 'utf8'),
    ).toBe('works\n')
  })

  it('refuses a second start of the same command while the first process still prints', async () => {
    const first = commandRunning(
      "console.log('first'); const print = setInterval(() => console.log('first'), 20); setTimeout(() => clearInterval(print), 1500)",
    )
    const client = new DetachedProcessClient()
    await client.start(first)

    const second = await client.start({
      ...first,
      args: [
        '-e',
        "setTimeout(() => { console.error('It is already running.'); process.exit(1) }, 500)",
      ],
    })

    expect(second).toStrictEqual({ status: 'refused', reason: 'It is already running.' })
  })

  it.each([0, 3])(
    'reports a process as started when it stops with exit code %i',
    async (exitCode) => {
      const command = commandRunning(`process.exit(${String(exitCode)})`)

      expect(await new DetachedProcessClient().start(command)).toStrictEqual({ status: 'started' })
    },
  )

  it.each([
    {
      ending: 'the last line of its errors',
      script: "console.error('a warning\\nThe issue is taken.\\n'); process.exit(1)",
      reason: 'The issue is taken.',
    },
    {
      ending: 'its exit code',
      script: 'process.exit(7)',
      reason: 'The command stopped with exit code 7 and gave no reason.',
    },
    {
      ending: 'that it was stopped',
      script: "process.kill(process.pid, 'SIGKILL')",
      reason: 'The command was stopped before it printed anything.',
    },
  ])('refuses with $ending when the process stops early', async ({ script, reason }) => {
    expect(await new DetachedProcessClient().start(commandRunning(script))).toStrictEqual({
      status: 'refused',
      reason,
    })
  })

  it('refuses a program that does not exist', async () => {
    const start = await new DetachedProcessClient().start({
      ...commandRunning(''),
      executablePath: '/missing/program',
    })

    expect(start).toStrictEqual({
      status: 'refused',
      reason: 'spawn /missing/program ENOENT',
    })
  })

  it('stops a process that prints nothing in time', async () => {
    const start = await new DetachedProcessClient(200).start(
      commandRunning('setTimeout(() => {}, 60_000)'),
    )

    expect(start).toStrictEqual({
      status: 'refused',
      reason: 'The command printed nothing for 0.2 seconds, so it was stopped.',
    })
  })
})
