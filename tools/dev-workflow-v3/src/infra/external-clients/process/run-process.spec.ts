import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { runProcess } from './run-process'

const directory = { path: '' }

beforeEach(() => {
  directory.path = mkdtempSync(join(tmpdir(), 'factory-process-'))
})

async function runScript(script: string) {
  return await runProcess({
    command: 'node',
    arguments: ['-e', script],
    workingDirectory: directory.path,
  })
}

const failsLoudly = `
  for (let line = 1; line <= 60; line += 1) console.log('line ' + line)
  console.error('It broke.')
  process.exit(7)
`

describe('runProcess', () => {
  it('returns the whole output of a process that succeeds', async () => {
    expect(await runScript('console.log("one\\ntwo")')).toStrictEqual({
      stdout: 'one\ntwo\n',
      stderr: '',
      exitCode: 0,
    })
  })

  it('returns the exit code of a process that fails', async () => {
    expect((await runScript(failsLoudly)).exitCode).toBe(7)
  })

  it('returns only the last lines of a process that fails', async () => {
    const lines = (await runScript(failsLoudly)).stdout.split('\n')

    expect([lines[0], lines.length]).toStrictEqual(['line 21', 40])
  })

  it('points to the whole output of a process that fails', async () => {
    const { stderr } = await runScript(failsLoudly)

    expect(stderr).toMatch(/^It broke\.\nFull log: .*\.factory\/logs\/\d+-node\.log$/)
  })

  it('saves the whole output of a process that fails', async () => {
    await runScript(failsLoudly)
    const logs = join(directory.path, '.factory', 'logs')
    const [log] = readdirSync(logs)

    expect(readFileSync(join(logs, String(log)), 'utf8')).toContain('line 1\n')
  })

  it('counts a process that was killed as failed', async () => {
    expect((await runScript('process.kill(process.pid)')).exitCode).toBe(1)
  })

  it('explains that a command did not start', async () => {
    const output = await runProcess({
      command: 'no-such-command',
      arguments: [],
      workingDirectory: directory.path,
    })

    expect(output).toMatchObject({
      exitCode: 1,
      stderr: expect.stringContaining("The command didn't run."),
    })
  })
})
