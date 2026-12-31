import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { makeTempDir, removeTempDirectories } from './agent-connect-fixtures'
import { agentPresenceBeaconIn, presenceFilePathIn } from './agent-presence-beacon'

const PRESENCE_SEEN_AT = Date.parse('2026-12-05T23:14:07.000Z')

function presenceRecordIn(presenceFilePath: string): unknown {
  return JSON.parse(readFileSync(presenceFilePath, 'utf8'))
}

describe('presenceFilePathIn', () => {
  it('keeps the record beside the telemetry database, out of the planning directory', () => {
    expect(presenceFilePathIn('/working')).toBe('/working/.factory/agent-presence.json')
  })
})

describe('agentPresenceBeaconIn', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('records the moment the bridge looked', () => {
    const presenceFilePath = presenceFilePathIn(makeTempDir('sf-agent-presence-'))

    agentPresenceBeaconIn(presenceFilePath, { nowMs: () => PRESENCE_SEEN_AT }).recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })

  it('writes the record at most once every five seconds', () => {
    const presenceFilePath = presenceFilePathIn(makeTempDir('sf-agent-presence-'))
    const now = { ms: PRESENCE_SEEN_AT }
    const beacon = agentPresenceBeaconIn(presenceFilePath, { nowMs: () => now.ms })

    beacon.recordSeen()
    now.ms += 1000
    beacon.recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })

    now.ms += 4000
    beacon.recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:12.000Z',
    })
  })
})
