import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'

const SQLITE_BUSY = 5
const LOCK_FILE_EXTENSION = '.lock'

const lockedSchema = z.object({ errcode: z.literal(SQLITE_BUSY) })

/**
 * @riviere-role external-client-service
 * @riviere-role-justification Tells which lock files of a directory belong to a living process. A process locks a file through SQLite, so the operating system releases it when the process ends for any reason.
 */
export class SqliteFileLocks {
  constructor(private readonly directory: string) {}

  isTaken(name: string): boolean {
    const file = path.join(this.directory, `${name}${LOCK_FILE_EXTENSION}`)
    return existsSync(file) && isLocked(file)
  }

  listTaken(): readonly string[] {
    if (!existsSync(this.directory)) {
      return []
    }
    return readdirSync(this.directory)
      .filter((file) => file.endsWith(LOCK_FILE_EXTENSION))
      .map((file) => path.basename(file, LOCK_FILE_EXTENSION))
      .filter((name) => this.isTaken(name))
  }
}

/** Reading fails while another process has the lock. */
function isLocked(file: string): boolean {
  const database = new DatabaseSync(file, { readOnly: true })
  try {
    database.prepare('select name from sqlite_master').all()
    return false
  } catch (error) {
    if (lockedSchema.safeParse(error).success) {
      return true
    }
    throw error
  } finally {
    database.close()
  }
}
