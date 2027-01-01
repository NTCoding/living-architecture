import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, onTestFinished } from 'vitest'
import { SqliteFileLocks } from './sqlite-file-locks'

function lockDirectory(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-locks-'))
  onTestFinished(() => {
    rmSync(directory, { recursive: true, force: true })
  })
  return directory
}

function takeLock(directory: string, name: string): DatabaseSync {
  const lock = new DatabaseSync(path.join(directory, `${name}.lock`))
  lock.exec('begin exclusive')
  return lock
}

describe('SqliteFileLocks', () => {
  describe('isTaken', () => {
    it('is true while somebody has the lock', () => {
      const directory = lockDirectory()
      const lock = takeLock(directory, '501')

      expect(new SqliteFileLocks(directory).isTaken('501')).toBe(true)
      lock.close()
    })

    it('is false once the lock is released', () => {
      const directory = lockDirectory()
      takeLock(directory, '501').close()

      expect(new SqliteFileLocks(directory).isTaken('501')).toBe(false)
    })

    it('is false for a lock that nobody ever took', () => {
      expect(new SqliteFileLocks(lockDirectory()).isTaken('501')).toBe(false)
    })

    it('throws when the file is no lock', () => {
      const directory = lockDirectory()
      writeFileSync(path.join(directory, '501.lock'), 'This is a text, and not a database at all.')

      expect(() => new SqliteFileLocks(directory).isTaken('501')).toThrow('file is not a database')
    })
  })

  describe('listTaken', () => {
    it('lists only the locks that somebody has', () => {
      const directory = lockDirectory()
      const lock = takeLock(directory, '501')
      takeLock(directory, '502').close()
      writeFileSync(path.join(directory, 'notes.txt'), '')

      expect(new SqliteFileLocks(directory).listTaken()).toStrictEqual(['501'])
      lock.close()
    })

    it('lists nothing when the directory is missing', () => {
      const missing = path.join(lockDirectory(), 'missing')

      expect(new SqliteFileLocks(missing).listTaken()).toStrictEqual([])
    })
  })
})
