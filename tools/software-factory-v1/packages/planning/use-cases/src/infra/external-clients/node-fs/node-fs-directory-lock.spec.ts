import { spawnSync } from 'node:child_process'
import { chmod, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DirectoryLockHeldError, withFilesystemDirectoryLock } from './node-fs-directory-lock'

const LOCK_FILE_NAME = '.sample.lock'
const INIT_PROCESS_ID = 1

const workspace = { directory: '' }

function lockPath(): string {
  return join(workspace.directory, LOCK_FILE_NAME)
}

function stoppedProcessId(): number {
  return spawnSync(process.execPath, ['--version']).pid
}

function lockOwnedBy(processId: number): string {
  return JSON.stringify({ processId })
}

function runLocked<T>(operation: () => Promise<T>, maxAttempts?: number): Promise<T> {
  return withFilesystemDirectoryLock(
    { lockDirectory: workspace.directory, lockFileName: LOCK_FILE_NAME },
    operation,
    maxAttempts,
  )
}

beforeEach(async () => {
  workspace.directory = await mkdtemp(join(tmpdir(), 'sf-node-fs-lock-'))
})

afterEach(async () => {
  await rm(workspace.directory, { recursive: true, force: true })
})

describe('withFilesystemDirectoryLock', () => {
  it('runs operations one at a time', async () => {
    const steps: string[] = []
    const operation = (label: string) => async () => {
      steps.push(`${label} starts`)
      await new Promise((resolve) => setTimeout(resolve, 15))
      steps.push(`${label} ends`)
    }

    await Promise.all([runLocked(operation('first')), runLocked(operation('second'))])

    const [firstLabel, secondLabel] =
      steps[0] === 'first starts' ? ['first', 'second'] : ['second', 'first']
    expect(steps).toStrictEqual([
      `${firstLabel} starts`,
      `${firstLabel} ends`,
      `${secondLabel} starts`,
      `${secondLabel} ends`,
    ])
  })

  it('leaves no lock file behind when the operation fails', async () => {
    await expect(runLocked(() => Promise.reject(new RangeError('refused')))).rejects.toThrow(
      'refused',
    )

    expect(await readdir(workspace.directory)).toStrictEqual([])
  })

  it.each([
    { owner: 'a process that has stopped', content: () => lockOwnedBy(stoppedProcessId()) },
    { owner: 'nobody', content: () => '' },
    { owner: 'an unreadable process id', content: () => '{"processId":"seven"}' },
  ])('takes over a lock left behind by $owner', async ({ content }) => {
    await writeFile(lockPath(), content())

    expect(await runLocked(() => Promise.resolve('acquired'))).toBe('acquired')
    expect(await readdir(workspace.directory)).toStrictEqual([])
  })

  it.each([
    { owner: 'this process', processId: process.pid },
    { owner: 'a process of another user', processId: INIT_PROCESS_ID },
  ])('refuses to run while $owner still has the lock', async ({ processId }) => {
    await writeFile(lockPath(), lockOwnedBy(processId))

    await expect(runLocked(() => Promise.resolve('unreachable'), 1)).rejects.toThrow(
      DirectoryLockHeldError,
    )
    expect(await readdir(workspace.directory)).toStrictEqual([LOCK_FILE_NAME])
  })

  it('leaves an abandoned lock to the process that is already taking it over', async () => {
    await writeFile(lockPath(), lockOwnedBy(stoppedProcessId()))
    await writeFile(`${lockPath()}.takeover`, lockOwnedBy(process.pid))

    await expect(runLocked(() => Promise.resolve('unreachable'), 2)).rejects.toThrow(
      DirectoryLockHeldError,
    )
  })

  it('waits when the lock disappears while its owner is being looked up', async () => {
    await symlink(join(workspace.directory, 'released'), lockPath())

    await expect(runLocked(() => Promise.resolve('unreachable'), 1)).rejects.toThrow(
      DirectoryLockHeldError,
    )
  })

  it('throws the filesystem error when the lock file cannot be created', async () => {
    await chmod(workspace.directory, 0o500)

    try {
      await expect(runLocked(() => Promise.resolve('unreachable'))).rejects.toThrow(/EACCES/u)
    } finally {
      await chmod(workspace.directory, 0o700)
    }
  })
})
