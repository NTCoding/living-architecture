import { rm, rmdir, stat } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { z } from 'zod'
import {
  filesystemPathExists,
  isFilesystemErrorWithCode,
  readFilesystemTextFile,
  writeFilesystemTextFileAtomically,
} from './node-fs-client'

const READ_DEFAULT_MAX_ATTEMPTS = 100

const fileChangesSchema = z.array(
  z.object({ relativePath: z.string().min(1), content: z.string().nullable() }),
)

/** @riviere-role external-client-error */
export class FilesystemFileSetBusyError extends Error {
  constructor(readonly directoryPath: string) {
    super(`The files in '${directoryPath}' kept changing while they were being read.`)
    this.name = 'FilesystemFileSetBusyError'
  }
}

/**
 * @riviere-role external-client-model
 * Files that only make sense together. While they are being changed, the journal keeps the contents
 * they had before.
 */
export interface FilesystemFileSet {
  readonly directoryPath: string
  readonly journalPath: string
}

/**
 * @riviere-role external-client-model
 * The new content of one file of the set, or null to remove the file.
 */
export interface FilesystemFileChange {
  readonly relativePath: string
  readonly content: string | null
}

async function removeDirectoryWhenEmpty(directoryPath: string): Promise<void> {
  try {
    await rmdir(directoryPath)
  } catch (error) {
    if (!['ENOTEMPTY', 'ENOENT'].some((code) => isFilesystemErrorWithCode(error, code))) {
      throw error
    }
  }
}

async function applyChange(directoryPath: string, change: FilesystemFileChange): Promise<void> {
  const filePath = join(directoryPath, change.relativePath)
  if (change.content === null) {
    await rm(filePath, { force: true })
    return
  }
  await writeFilesystemTextFileAtomically(filePath, change.content)
}

async function applyChanges(
  directoryPath: string,
  changes: readonly FilesystemFileChange[],
): Promise<void> {
  for (const change of changes) {
    await applyChange(directoryPath, change)
  }
}

function directoriesLeftEmptyBy(
  directoryPath: string,
  changes: readonly FilesystemFileChange[],
): readonly string[] {
  const subdirectories = changes
    .filter((change) => change.content === null)
    .map((change) => dirname(join(directoryPath, change.relativePath)))
    .filter((path) => relative(directoryPath, path) !== '')
  return [...new Set(subdirectories), directoryPath]
}

/**
 * @riviere-role external-client-service
 * Puts back the contents the files had before a change that never finished. It does nothing when no
 * change was interrupted, and it can be interrupted itself and run again.
 */
export async function restoreInterruptedFilesystemFileSet(
  fileSet: FilesystemFileSet,
): Promise<void> {
  const journal = await readFilesystemTextFile(fileSet.journalPath)
  if (journal === null) {
    return
  }
  const previousContents = fileChangesSchema.parse(JSON.parse(journal))
  await applyChanges(fileSet.directoryPath, previousContents)
  for (const directoryPath of directoriesLeftEmptyBy(fileSet.directoryPath, previousContents)) {
    await removeDirectoryWhenEmpty(directoryPath)
  }
  await rm(fileSet.journalPath, { force: true })
}

/**
 * @riviere-role external-client-service
 * Changes every file or none of them. The change counts from the moment the journal is removed, so a
 * failure or a crash before that puts every file back. The caller makes sure only one change of the
 * set runs at a time.
 */
export async function replaceFilesystemFileSet(
  fileSet: FilesystemFileSet,
  changes: readonly FilesystemFileChange[],
): Promise<void> {
  const previousContents = await Promise.all(
    changes.map(async (change) => ({
      relativePath: change.relativePath,
      content: await readFilesystemTextFile(join(fileSet.directoryPath, change.relativePath)),
    })),
  )
  await writeFilesystemTextFileAtomically(fileSet.journalPath, JSON.stringify(previousContents))
  try {
    await applyChanges(fileSet.directoryPath, changes)
  } catch (error) {
    await restoreInterruptedFilesystemFileSet(fileSet)
    throw error
  }
  await rm(fileSet.journalPath, { force: true })
}

async function lastChangeOf(directoryPath: string): Promise<bigint | null> {
  try {
    return (await stat(directoryPath, { bigint: true })).mtimeNs
  } catch (error) {
    if (isFilesystemErrorWithCode(error, 'ENOENT')) {
      return null
    }
    throw error
  }
}

/**
 * @riviere-role external-client-service
 * Reads the files as they were after one whole change, never halfway through one. A read that a
 * change overlapped is thrown away and done again. Reading writes nothing, so somebody watching the
 * directory isn't woken by a read.
 */
export async function readFilesystemFileSet<T>(
  input: {
    readonly fileSet: FilesystemFileSet
    readonly read: () => Promise<T>
    readonly waitForChangeInProgress: () => Promise<void>
  },
  maxAttempts = READ_DEFAULT_MAX_ATTEMPTS,
): Promise<T> {
  if (maxAttempts <= 0) {
    throw new FilesystemFileSetBusyError(input.fileSet.directoryPath)
  }
  if (filesystemPathExists(input.fileSet.journalPath)) {
    await input.waitForChangeInProgress()
    return readFilesystemFileSet(input, maxAttempts - 1)
  }
  const changeBefore = await lastChangeOf(input.fileSet.directoryPath)
  const [outcome] = await Promise.allSettled([input.read()])
  const changeAfter = await lastChangeOf(input.fileSet.directoryPath)
  if (filesystemPathExists(input.fileSet.journalPath) || changeBefore !== changeAfter) {
    return readFilesystemFileSet(input, maxAttempts - 1)
  }
  if (outcome.status === 'rejected') {
    throw outcome.reason
  }
  return outcome.value
}
