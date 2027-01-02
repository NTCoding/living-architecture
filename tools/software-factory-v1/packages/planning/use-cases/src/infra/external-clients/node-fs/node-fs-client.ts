import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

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
export function isFilesystemErrorWithCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code
}

/** @riviere-role external-client-service */
export async function readFilesystemTextFile(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, 'utf8')
  } catch (error) {
    if (isFilesystemErrorWithCode(error, 'ENOENT')) {
      return null
    }
    throw error
  }
}

/** @riviere-role external-client-service */
export async function requireFilesystemTextFileWithTimestamp(
  filePath: string,
): Promise<FilesystemTextFile> {
  if (!filesystemPathExists(filePath)) {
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
export function filesystemPathExists(path: string): boolean {
  return existsSync(path)
}

/** @riviere-role external-client-service */
export async function listFilesystemDirectory(
  directoryPath: string,
): Promise<readonly FilesystemEntry[]> {
  if (!filesystemPathExists(directoryPath)) {
    return []
  }
  const entries = await readdir(directoryPath, { withFileTypes: true })
  return entries.map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory() }))
}
