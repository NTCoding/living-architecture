import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/** @riviere-role external-client-error */
export class JsonFileParseError extends Error {
  constructor(
    readonly filePath: string,
    readonly reason: string,
  ) {
    super(`Invalid JSON file "${filePath}": ${reason}`)
    this.name = 'JsonFileParseError'
  }
}

/**
 * @riviere-role external-client-service
 * Reads and parses a JSON file on disk, returning null when the file does not exist.
 */
export function readOptionalJsonFile(filePath: string): unknown {
  if (!existsSync(filePath)) {
    return null
  }
  const content = readFileSync(filePath, 'utf8')
  try {
    return JSON.parse(content)
  } catch (error) {
    throw new JsonFileParseError(filePath, String(error))
  }
}

/**
 * @riviere-role external-client-service
 * Formats and writes a JSON value to disk, creating parent directories if needed.
 */
export function writeJsonFile(filePath: string, value: unknown): void {
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}
