import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { makeTempDir, removeTempDirectories } from './agent-connect-fixtures'
import { agentPresenceFilePathOf } from '@software-factory/planning-use-cases/node'
import { agentPresenceBeaconIn } from './agent-presence-beacon'

const ARTIFACTS_DIRECTORY = 'artifacts/planning/PRDs'
const PRESENCE_SEEN_AT = Date.parse('2026-12-05T23:14:07.000Z')

function presenceRecordIn(workingDirectory: string): unknown {
  const recordPath = agentPresenceFilePathOf({
    workingDirectory,
    artifactsDirectory: ARTIFACTS_DIRECTORY,
  })
  return JSON.parse(readFileSync(recordPath, 'utf8'))
}

describe('agentPresenceBeaconIn', () => {
  afterEach(() => {
    removeTempDirectories()
  })

  it('records the moment the bridge looked', () => {
    const workingDirectory = makeTempDir('sf-agent-presence-')

    agentPresenceBeaconIn(workingDirectory, { nowMs: () => PRESENCE_SEEN_AT }).recordSeen(
      ARTIFACTS_DIRECTORY,
    )

    expect(presenceRecordIn(workingDirectory)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })

  it('keeps the recorded moment when the bridge looks again one second later', () => {
    const workingDirectory = makeTempDir('sf-agent-presence-')
    const now = { ms: PRESENCE_SEEN_AT }
    const beacon = agentPresenceBeaconIn(workingDirectory, { nowMs: () => now.ms })
    beacon.recordSeen(ARTIFACTS_DIRECTORY)

    now.ms += 1000
    beacon.recordSeen(ARTIFACTS_DIRECTORY)

    expect(presenceRecordIn(workingDirectory)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })

  it('records the new moment when the bridge looks again five seconds later', () => {
    const workingDirectory = makeTempDir('sf-agent-presence-')
    const now = { ms: PRESENCE_SEEN_AT }
    const beacon = agentPresenceBeaconIn(workingDirectory, { nowMs: () => now.ms })
    beacon.recordSeen(ARTIFACTS_DIRECTORY)

    now.ms += 5000
    beacon.recordSeen(ARTIFACTS_DIRECTORY)

    expect(presenceRecordIn(workingDirectory)).toStrictEqual({
      lastSeenAt: '2026-12-05T23:14:12.000Z',
    })
  })
})
