import { randomUUID } from 'node:crypto'
import { link, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { isFilesystemErrorWithCode, readFilesystemTextFile } from './node-fs-client'

const LOCK_RETRY_DELAY_MS = 10
const LOCK_DEFAULT_MAX_ATTEMPTS = 500

const lockOwnerSchema = z.object({ processId: z.number().int().positive() })

/** @riviere-role external-client-error */
export class DirectoryLockHeldError extends Error {
  constructor(readonly lockPath: string) {
    super(`Another process kept the lock '${lockPath}' for too long, so nothing was changed.`)
    this.name = 'DirectoryLockHeldError'
  }
}

/** @riviere-role external-client-model */
export interface DirectoryLockLocation {
  readonly lockDirectory: string
  readonly lockFileName: string
}

function parseLockOwner(content: string): z.infer<typeof lockOwnerSchema> | undefined {
  try {
    return lockOwnerSchema.safeParse(JSON.parse(content)).data
  } catch {
    return undefined
  }
}

function isProcessRunning(processId: number): boolean {
  try {
    process.kill(processId, 0)
    return true
  } catch (error) {
    return !isFilesystemErrorWithCode(error, 'ESRCH')
  }
}

function isAbandoned(lockContent: string): boolean {
  const owner = parseLockOwner(lockContent)
  return owner === undefined || !isProcessRunning(owner.processId)
}

/**
 * The lock file appears with its owner already written in it, so no other process can ever read a
 * lock without an owner.
 */
async function createLockFile(lockPath: string): Promise<boolean> {
  const preparedPath = `${lockPath}.${randomUUID()}.tmp`
  try {
    await writeFile(preparedPath, JSON.stringify({ processId: process.pid }), 'utf8')
    await link(preparedPath, lockPath)
    return true
  } catch (error) {
    if (isFilesystemErrorWithCode(error, 'EEXIST')) {
      return false
    }
    throw error
  } finally {
    await rm(preparedPath, { force: true })
  }
}

/**
 * Two waiting processes can both find the same abandoned lock. Only the one that creates the
 * takeover file looks at the lock and removes it, so the lock of a process that got in between is
 * never removed.
 */
async function removeLockWhenAbandoned(lockPath: string): Promise<void> {
  const takeoverPath = `${lockPath}.takeover`
  if (!(await createLockFile(takeoverPath))) {
    return
  }
  try {
    const lockContent = await readFilesystemTextFile(lockPath)
    if (lockContent !== null && isAbandoned(lockContent)) {
      await rm(lockPath, { force: true })
    }
  } finally {
    await rm(takeoverPath, { force: true })
  }
}

async function acquireDirectoryLock(lockPath: string, attemptsLeft: number): Promise<void> {
  if (await createLockFile(lockPath)) {
    return
  }
  if (attemptsLeft <= 0) {
    throw new DirectoryLockHeldError(lockPath)
  }
  await removeLockWhenAbandoned(lockPath)
  await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_DELAY_MS))
  return acquireDirectoryLock(lockPath, attemptsLeft - 1)
}

/**
 * @riviere-role external-client-service
 * Runs one operation at a time across every process that uses the same lock file. A process that
 * stops without releasing the lock doesn't block the others, because its lock is removed.
 */
export async function withFilesystemDirectoryLock<T>(
  location: DirectoryLockLocation,
  operation: () => Promise<T>,
  maxAttempts = LOCK_DEFAULT_MAX_ATTEMPTS,
): Promise<T> {
  await mkdir(location.lockDirectory, { recursive: true })
  const lockPath = join(location.lockDirectory, location.lockFileName)
  await acquireDirectoryLock(lockPath, maxAttempts)
  try {
    return await operation()
  } finally {
    await rm(lockPath, { force: true })
  }
}
