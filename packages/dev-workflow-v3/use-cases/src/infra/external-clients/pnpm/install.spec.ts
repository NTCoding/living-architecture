import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../process/__fixtures__/command-test-fixtures'
import { installPnpmDependencies } from './install'

describe('installPnpmDependencies', () => {
  it('installs from the lockfile in the worktree', async () => {
    const runCommand = fakeCommands([{ stdout: '', stderr: '', exitCode: 0 }])

    await installPnpmDependencies(runCommand, '/worktree')

    expect(runCommand.requests[0]?.arguments).toStrictEqual(['install', '--frozen-lockfile'])
    expect(runCommand.requests[0]?.workingDirectory).toBe('/worktree')
  })

  it('fails when the install fails', async () => {
    const runCommand = fakeCommands([{ stdout: '', stderr: 'lockfile mismatch', exitCode: 1 }])

    await expect(installPnpmDependencies(runCommand, '/worktree')).rejects.toThrow(
      'lockfile mismatch',
    )
  })
})
