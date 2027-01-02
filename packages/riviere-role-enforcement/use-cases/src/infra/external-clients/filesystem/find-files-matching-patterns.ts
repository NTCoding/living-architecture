import { minimatch } from 'minimatch'
import type { PathLike } from 'node:fs'
import path from 'node:path'

type ReadDirectory = (
  rootDir: PathLike,
  options: {
    withFileTypes: true
  },
) => Array<{
  isDirectory: () => boolean
  isFile: () => boolean
  isSymbolicLink: () => boolean
  name: string
}>

/** @riviere-role external-client-service */
export function findFilesMatchingPatterns(
  rootDir: string,
  includePatterns: readonly string[],
  ignorePatterns: readonly string[],
  readDirectory: ReadDirectory,
): string[] {
  const scanDirectories = includePatterns.map((pattern) => extractScanDirectory(pattern))
  const canContainMatches = (directoryPath: string): boolean =>
    includePatterns.some((pattern) =>
      minimatch(directoryPath, pattern, { dot: true, partial: true }),
    )
  const files = scanDirectories.flatMap((scanDirectory) =>
    walkDirectory(path.join(rootDir, scanDirectory), scanDirectory, {
      canContainMatches,
      readDirectory,
    }),
  )
  return files
    .filter((filePath) => matchesAny(filePath, includePatterns))
    .filter((filePath) => !matchesAny(filePath, ignorePatterns))
}

function extractScanDirectory(includePattern: string): string {
  const segments = includePattern.split('/')
  const staticSegments: string[] = []
  for (const segment of segments) {
    if (segment.includes('*') || segment.includes('{') || segment.includes('?')) {
      break
    }
    staticSegments.push(segment)
  }
  return staticSegments.join('/')
}

interface DirectoryWalk {
  readonly canContainMatches: (directoryPath: string) => boolean
  readonly readDirectory: ReadDirectory
}

function walkDirectory(
  absoluteDirectory: string,
  relativeDirectory: string,
  walk: DirectoryWalk,
): string[] {
  return walk.readDirectory(absoluteDirectory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(absoluteDirectory, entry.name)
    const relativePath = normalizePath(path.join(relativeDirectory, entry.name))
    if (entry.isFile()) {
      return [relativePath]
    }
    if (entry.isDirectory() && !entry.isSymbolicLink() && walk.canContainMatches(relativePath)) {
      return walkDirectory(absolutePath, relativePath, walk)
    }
    return []
  })
}

function matchesAny(filePath: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) => minimatch(filePath, pattern, { dot: true }))
}

function normalizePath(value: string): string {
  return value.replaceAll('\\', '/')
}
