import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGhCommandRunner } from './create-gh-command-runner'

const SOURCE_FLAG = '-e'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('createGhCommandRunner', () => {
  it('captures stdout with exit code zero when the command succeeds', async () => {
    const runner = createGhCommandRunner({ executablePath: process.execPath })

    const output = await runner.runGhCommand([SOURCE_FLAG, 'process.stdout.write("gh output")'])

    expect(output.exitCode).toBe(0)
    expect(output.stdout).toBe('gh output')
  })

  it('gives the command its input', async () => {
    const runner = createGhCommandRunner({ executablePath: process.execPath })

    const output = await runner.runGhCommand(
      [SOURCE_FLAG, 'process.stdin.pipe(process.stdout)'],
      'a plan',
    )

    expect(output.stdout).toBe('a plan')
  })

  it('returns the output of a command that stops before it reads its input', async () => {
    const runner = createGhCommandRunner({ executablePath: process.execPath })

    const output = await runner.runGhCommand(
      [SOURCE_FLAG, 'process.stdout.write("done"); process.exit(0)'],
      'a plan '.repeat(1_000_000),
    )

    expect(output.stdout).toBe('done')
  })

  it('returns the exit code of a command that fails, with its error stream', async () => {
    const runner = createGhCommandRunner({ executablePath: process.execPath })

    const output = await runner.runGhCommand([
      SOURCE_FLAG,
      'process.stderr.write("boom"); process.exit(3)',
    ])

    expect(output.exitCode).toBe(3)
    expect(output.stderr).toBe('boom')
  })

  it('runs the gh of the PATH when no executable is given', async () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'sf-gh-on-path-'))
    writeFileSync(path.join(directory, 'gh'), '#!/bin/sh\nprintf "gh %s" "$1"\n', { mode: 0o755 })
    vi.stubEnv('PATH', directory)

    const output = await createGhCommandRunner().runGhCommand(['--version'])

    expect(output).toStrictEqual({ exitCode: 0, stdout: 'gh --version', stderr: '' })
    rmSync(directory, { recursive: true, force: true })
  })

  it('stops a command that takes longer than the timeout', async () => {
    const runner = createGhCommandRunner({
      executablePath: process.execPath,
      timeoutMilliseconds: 50,
    })

    const output = await runner.runGhCommand([SOURCE_FLAG, 'setInterval(() => undefined, 1000)'])

    expect(output.exitCode).toBe(1)
  })

  it('reports a missing executable as a failed command', async () => {
    const runner = createGhCommandRunner({ executablePath: '/nowhere/gh-is-not-here' })

    const output = await runner.runGhCommand(['issue', 'list'])

    expect(output.exitCode).toBe(1)
    expect(output.stderr).toContain('ENOENT')
  })
})
