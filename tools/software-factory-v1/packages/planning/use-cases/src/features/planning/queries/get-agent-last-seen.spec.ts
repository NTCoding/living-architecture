import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GetAgentLastSeen } from '../../../index'
import { AgentLastSeenLoader } from '../../../node'

const workspace = { directory: '' }

function recordFilePath(): string {
  return join(workspace.directory, 'agent-presence.json')
}

function getAgentLastSeen() {
  return new GetAgentLastSeen(new AgentLastSeenLoader()).execute({
    recordFilePath: recordFilePath(),
  })
}

beforeEach(() => {
  workspace.directory = mkdtempSync(join(tmpdir(), 'agent-last-seen-'))
})

afterEach(() => {
  rmSync(workspace.directory, { recursive: true, force: true })
})

describe('GetAgentLastSeen', () => {
  it('returns the moment the agent bridge last looked for work', async () => {
    writeFileSync(recordFilePath(), JSON.stringify({ lastSeenAt: '2026-12-05T23:14:07.000Z' }))

    expect(await getAgentLastSeen()).toStrictEqual({ lastSeenAt: '2026-12-05T23:14:07.000Z' })
  })

  it('returns null when no agent has ever looked for work', async () => {
    expect(await getAgentLastSeen()).toStrictEqual({ lastSeenAt: null })
  })

  it('returns null while the bridge is halfway through writing its record', async () => {
    writeFileSync(recordFilePath(), '{"lastSeenAt":"2026-12-0')

    expect(await getAgentLastSeen()).toStrictEqual({ lastSeenAt: null })
  })

  it('returns null when the record has no valid date', async () => {
    writeFileSync(recordFilePath(), JSON.stringify({ lastSeenAt: 'just now' }))

    expect(await getAgentLastSeen()).toStrictEqual({ lastSeenAt: null })
  })
})
