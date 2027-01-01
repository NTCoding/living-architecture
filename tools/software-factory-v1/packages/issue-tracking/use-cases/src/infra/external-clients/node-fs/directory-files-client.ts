import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'

/** @riviere-role external-client-model */
export interface DirectoryFile {
  /** Relative to the directory, with "/" between its parts. */
  readonly path: string
  readonly contents: Uint8Array
}

/** @riviere-role external-client-error */
export class DirectoryOutsideRepositoryError extends Error {
  constructor(directoryPath: string) {
    super(`"${directoryPath}" is not in a git repository.`)
    this.name = 'DirectoryOutsideRepositoryError'
  }
}

/**
 * @riviere-role external-client-service
 * Reads the files in a directory and below it. Hidden files stay out, because programs keep their
 * own notes in them.
 */
export function readDirectoryFiles(directoryPath: string): readonly DirectoryFile[] {
  if (!existsSync(directoryPath)) {
    return []
  }
  return readdirSync(directoryPath, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => {
      const filePath = path.join(entry.parentPath, entry.name)
      return {
        path: slashed(path.relative(directoryPath, filePath)),
        contents: readFileSync(filePath),
      }
    })
    .toSorted((first, second) => first.path.localeCompare(second.path))
}

/**
 * @riviere-role external-client-service
 * The path of a directory inside its git repository. A link to the directory counts as the directory
 * itself, because that is where git keeps the files.
 */
export function repositoryPathOf(directoryPath: string): string {
  return slashed(path.relative(repositoryRootOf(directoryPath), realpathSync(directoryPath)))
}

/** @riviere-role external-client-service */
export function repositoryRootOf(directoryPath: string): string {
  const root = ancestorsOf(realpathSync(directoryPath)).find((ancestor) =>
    existsSync(path.join(ancestor, '.git')),
  )
  if (root === undefined) {
    throw new DirectoryOutsideRepositoryError(directoryPath)
  }
  return root
}

function ancestorsOf(directoryPath: string): readonly string[] {
  const parent = path.dirname(directoryPath)
  return parent === directoryPath ? [directoryPath] : [directoryPath, ...ancestorsOf(parent)]
}

function slashed(filePath: string): string {
  return filePath.split(path.sep).join('/')
}
