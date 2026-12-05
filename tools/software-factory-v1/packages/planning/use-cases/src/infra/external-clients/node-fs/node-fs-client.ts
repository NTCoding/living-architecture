import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import {
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
  type FileHandle,
} from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

const LOCK_RETRY_DELAY_MS = 10
const LOCK_DEFAULT_MAX_ATTEMPTS = 50

/** @riviere-role external-client-error */
export class FilesystemReadError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string,
  ) {
    super(`Cannot read the file '${filePath}': ${reason}`)
    this.name = 'FilesystemReadError'
  }
}

/** @riviere-role external-client-error */
export class FilesystemRemovalError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string,
  ) {
    super(`Cannot remove the file '${filePath}': ${reason}`)
    this.name = 'FilesystemRemovalError'
  }
}

/** @riviere-role external-client-model */
export interface FilesystemEntry {
  readonly name: string
  readonly isDirectory: boolean
}

/** @riviere-role external-client-model */
export interface FilesystemTextFile {
  readonly content: string
  readonly updatedAt: string
}

/** @riviere-role external-client-service */
export async function readFilesystemTextFile(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) {
    return null
  }
  return readFile(filePath, 'utf8')
}

/** @riviere-role external-client-service */
export async function requireFilesystemTextFileWithTimestamp(
  filePath: string,
): Promise<FilesystemTextFile> {
  if (!existsSync(filePath)) {
    throw new FilesystemReadError(filePath, 'the file disappeared while it was being read')
  }
  const content = await readFile(filePath, 'utf8')
  const fileStats = await stat(filePath)
  return { content, updatedAt: fileStats.mtime.toISOString() }
}

/** @riviere-role external-client-service */
export async function writeFilesystemTextFileAtomically(
  filePath: string,
  content: string,
): Promise<void> {
  const temporaryPath = join(dirname(filePath), `${basename(filePath)}.${randomUUID()}.tmp`)
  await mkdir(dirname(filePath), { recursive: true })
  await writeFile(temporaryPath, content, 'utf8')
  await rename(temporaryPath, filePath)
}

/** @riviere-role external-client-service */
export async function attemptFilesystemTextFileRemoval(
  filePath: string,
): Promise<FilesystemRemovalError | null> {
  try {
    await rm(filePath, { force: true })
    return null
  } catch (error) {
    return new FilesystemRemovalError(filePath, String(error))
  }
}

/** @riviere-role external-client-service */
export async function listFilesystemDirectory(
  directoryPath: string,
): Promise<readonly FilesystemEntry[]> {
  if (!existsSync(directoryPath)) {
    return []
  }
  const entries = await readdir(directoryPath, { withFileTypes: true })
  return entries.map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory() }))
}

async function acquireDirectoryLock(
  lockPath: string,
  attempt: number,
  maxAttempts: number,
): Promise<FileHandle> {
  try {
    return await open(lockPath, 'wx')
  } catch (error) {
    if (attempt >= maxAttempts) {
      throw error
    }
    await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_DELAY_MS))
    return acquireDirectoryLock(lockPath, attempt + 1, maxAttempts)
  }
}

/** @riviere-role external-client-service */
export async function withFilesystemDirectoryLock<T>(
  lockDirectory: string,
  lockFileName: string,
  operation: () => Promise<T>,
  maxAttempts = LOCK_DEFAULT_MAX_ATTEMPTS,
): Promise<T> {
  await mkdir(lockDirectory, { recursive: true })
  const lockPath = join(lockDirectory, lockFileName)
  const handle = await acquireDirectoryLock(lockPath, 0, maxAttempts)
  try {
    return await operation()
  } finally {
    await handle.close()
    await rm(lockPath, { force: true })
  }
}
