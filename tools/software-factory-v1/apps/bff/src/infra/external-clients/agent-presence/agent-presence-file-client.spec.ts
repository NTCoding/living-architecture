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
  it('reads the moment the agent bridge last looked', () => {
    const filePath = writtenPresenceFile(JSON.stringify({ lastSeenAt: '2026-12-05T23:14:07.000Z' }))

    expect(readAgentLastSeenAt(filePath)).toBe('2026-12-05T23:14:07.000Z')
  })

  it('reads a factory that keeps no record as an agent it has not seen', () => {
    expect(readAgentLastSeenAt(presenceFilePath())).toBeNull()
  })

  it('reads a record caught halfway through being written as nothing', () => {
    const filePath = writtenPresenceFile('{"lastSeenAt":"2026-12-0')

    expect(readAgentLastSeenAt(filePath)).toBeNull()
  })

  it('reads a record of another shape as nothing', () => {
    const filePath = writtenPresenceFile(JSON.stringify({ lastSeenAt: 'just now' }))

    expect(readAgentLastSeenAt(filePath)).toBeNull()
  })
})
