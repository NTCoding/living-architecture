import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'

const SQLITE_BUSY = 5

/** A program that looks whether the lock is taken holds it for a moment. */
const WAIT_FOR_A_LOOK_MS = 1_000

const lockedSchema = z.object({ errcode: z.literal(SQLITE_BUSY) })

/** @riviere-role external-client-error */
export class AlreadyRunning extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AlreadyRunning'
  }
}

/**
 * Does some work that no other process may do at the same time. SQLite locks the file, so the
 * operating system releases the lock when the process ends for any reason.
 *
 * @riviere-role external-client-service
 */
export async function runExclusively<Result>(
  lock: { readonly path: string; readonly whenTaken: string },
  work: () => Promise<Result>,
): Promise<Result> {
  mkdirSync(dirname(lock.path), { recursive: true })
  const database = new DatabaseSync(lock.path, { timeout: WAIT_FOR_A_LOOK_MS })
  try {
    takeLock(database, lock.whenTaken)
    return await work()
  } finally {
    database.close()
  }
}

/**
 * Whether a living process has the lock. Reading fails while another process has it, and a process
 * that is gone doesn't have it any more.
 *
 * @riviere-role external-client-service
 */
export function isLockTaken(path: string): boolean {
  if (!existsSync(path)) return false
  const database = new DatabaseSync(path, { readOnly: true })
  try {
    database.prepare('SELECT name FROM sqlite_master').all()
    return false
  } catch (error) {
    if (lockedSchema.safeParse(error).success) return true
    throw error
  } finally {
    database.close()
  }
}

function takeLock(database: DatabaseSync, whenTaken: string): void {
  try {
    database.exec('BEGIN EXCLUSIVE')
  } catch (error) {
    throw lockedSchema.safeParse(error).success ? new AlreadyRunning(whenTaken) : error
  }
}
