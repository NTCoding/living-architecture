import { describe, expect, it } from 'vitest'
import { createGhCommandRunner } from './create-gh-command-runner'

const SOURCE_FLAG = '-e'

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

  it('constructs a runnable command runner with default executable options', () => {
    const runner = createGhCommandRunner({ timeoutMilliseconds: 30_000 })

    expect(typeof runner.runGhCommand).toBe('function')
  })

  it('reports a missing executable as a failed command', async () => {
    const runner = createGhCommandRunner({ executablePath: '/nowhere/gh-is-not-here' })

    const output = await runner.runGhCommand(['issue', 'list'])

    expect(output.exitCode).toBe(1)
    expect(output.stderr).toContain('ENOENT')
  })
})
