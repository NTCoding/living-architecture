import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { AlreadyRunning, isLockTaken, runExclusively } from './run-exclusively'

function lock() {
  const directory = mkdtempSync(join(tmpdir(), 'factory-lock-'))
  return { path: join(directory, 'locks', '600.lock'), whenTaken: 'Something works on 600.' }
}

function notesInTheLockFile(): string {
  const path = join(mkdtempSync(join(tmpdir(), 'factory-lock-')), '600.lock')
  writeFileSync(path, 'A person wrote these notes in the lock file by accident. '.repeat(20))
  return path
}

describe('runExclusively', () => {
  it('returns what the work returns', async () => {
    expect(await runExclusively(lock(), async () => 'done')).toBe('done')
  })

  it('refuses work while other work has the lock', async () => {
    const taken = lock()
    const second = vi.fn(async () => 'second')

    await runExclusively(taken, async () => {
      await expect(runExclusively(taken, second)).rejects.toThrow(
        new AlreadyRunning('Something works on 600.'),
      )
    })

    expect(second).not.toHaveBeenCalled()
  })

  it('releases the lock when the work fails', async () => {
    const taken = lock()
    await runExclusively(taken, async () => {
      throw new AlreadyRunning('The work failed.')
    }).catch(() => null)

    expect(await runExclusively(taken, async () => 'next')).toBe('next')
  })

  it('fails when the lock file is something else', async () => {
    const path = notesInTheLockFile()

    await expect(
      runExclusively({ path, whenTaken: 'Something works on 600.' }, async () => 'done'),
    ).rejects.toThrow('file is not a database')
  })
})

describe('isLockTaken', () => {
  it('finds no lock before the first work', () => {
    expect(isLockTaken(lock().path)).toBe(false)
  })

  it('finds the lock while the work goes on', async () => {
    const taken = lock()

    expect(await runExclusively(taken, async () => isLockTaken(taken.path))).toBe(true)
  })

  it('finds no lock after the work', async () => {
    const taken = lock()
    await runExclusively(taken, async () => 'done')

    expect(isLockTaken(taken.path)).toBe(false)
  })

  it('fails when the lock file is something else', () => {
    expect(() => isLockTaken(notesInTheLockFile())).toThrow('file is not a database')
  })
})
