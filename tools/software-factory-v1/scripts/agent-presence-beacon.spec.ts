import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { makeTempDir, removeTempDirectories } from './agent-connect-fixtures'
import { agentPresenceBeaconIn, presenceFilePathIn } from './agent-presence-beacon'

const PRESENCE_SEEN_AT = Date.parse('2026-12-05T23:14:07.000Z')

function presenceRecordIn(presenceFilePath: string): unknown {
  return JSON.parse(readFileSync(presenceFilePath, 'utf8'))
}

describe('presenceFilePathIn', () => {
  it('returns agent-presence.json in the .factory folder of the working directory', () => {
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

  it('keeps the recorded moment when the bridge looks again one second later', () => {
    const presenceFilePath = presenceFilePathIn(makeTempDir('sf-agent-presence-'))
    const now = { ms: PRESENCE_SEEN_AT }
    const beacon = agentPresenceBeaconIn(presenceFilePath, { nowMs: () => now.ms })
    beacon.recordSeen()

    now.ms += 1000
    beacon.recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })

  it('records the new moment when the bridge looks again five seconds later', () => {
    const presenceFilePath = presenceFilePathIn(makeTempDir('sf-agent-presence-'))
    const now = { ms: PRESENCE_SEEN_AT }
    const beacon = agentPresenceBeaconIn(presenceFilePath, { nowMs: () => now.ms })
    beacon.recordSeen()

    now.ms += 5000
    beacon.recordSeen()

    expect(presenceRecordIn(presenceFilePath)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:12.000Z',
    })
  })
})
