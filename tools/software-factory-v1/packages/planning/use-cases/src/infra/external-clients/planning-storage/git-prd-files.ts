import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

/** @riviere-role external-client-error */
export class GitPrdFileContentError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string,
  ) {
    super(`Cannot read the planning file '${filePath}': ${reason}`)
    this.name = 'GitPrdFileContentError'
  }
}

/** @riviere-role external-client-error */
export class GitPrdFileRemovalError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string,
  ) {
    super(`Cannot remove the planning file '${filePath}': ${reason}`)
    this.name = 'GitPrdFileRemovalError'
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
    throw new GitPrdFileContentError(filePath, 'the file disappeared while it was being read')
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
): Promise<GitPrdFileRemovalError | null> {
  try {
    await rm(filePath, { force: true })
    return null
  } catch (error) {
    return new GitPrdFileRemovalError(filePath, String(error))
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
