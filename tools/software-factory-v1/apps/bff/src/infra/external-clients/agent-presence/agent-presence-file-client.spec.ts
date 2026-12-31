import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { readAgentLastSeenAt } from './agent-presence-file-client'

const temporaryDirectories: string[] = []

function presenceFilePath(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'factory-agent-presence-'))
  temporaryDirectories.push(directory)
  return path.join(directory, '.factory', 'agent-presence.json')
}

function writtenPresenceFile(record: string): string {
  const filePath = presenceFilePath()
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, record)
  return filePath
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

describe('readAgentLastSeenAt', () => {
  it('returns the lastSeenAt time of the presence file', () => {
    const filePath = writtenPresenceFile(JSON.stringify({ lastSeenAt: '2026-12-05T23:14:07.000Z' }))

    expect(readAgentLastSeenAt(filePath)).toBe('2026-12-05T23:14:07.000Z')
  })

  it('returns null when the presence file does not exist', () => {
    expect(readAgentLastSeenAt(presenceFilePath())).toBeNull()
  })

  it('returns null when the presence file is cut off in the middle of its JSON', () => {
    const filePath = writtenPresenceFile('{"lastSeenAt":"2026-12-0')

    expect(readAgentLastSeenAt(filePath)).toBeNull()
  })

  it('returns null when lastSeenAt is not a time', () => {
    const filePath = writtenPresenceFile(JSON.stringify({ lastSeenAt: 'just now' }))

    expect(readAgentLastSeenAt(filePath)).toBeNull()
  })
})
