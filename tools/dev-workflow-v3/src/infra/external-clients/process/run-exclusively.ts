import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'

const SQLITE_BUSY = 5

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
  const database = new DatabaseSync(lock.path)
  try {
    takeLock(database, lock.whenTaken)
    return await work()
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
