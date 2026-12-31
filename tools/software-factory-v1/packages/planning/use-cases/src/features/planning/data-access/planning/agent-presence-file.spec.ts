import { describe, expect, it } from 'vitest'
import { agentPresenceFilePathOf } from './agent-presence-file'

const REAL_PLANS = 'tools/software-factory-v1/artifacts/planning/PRDs'

describe('agentPresenceFilePathOf', () => {
  it('puts the record in the .factory folder of the working directory', () => {
    expect(
      agentPresenceFilePathOf({ workingDirectory: '/repo', artifactsDirectory: REAL_PLANS }),
    ).toBe('/repo/.factory/agent-presence/tools-software-factory-v1-artifacts-planning-PRDs.json')
  })

  it('gives the same record for a relative and an absolute path to one planning directory', () => {
    expect(
      agentPresenceFilePathOf({
        workingDirectory: '/repo',
        artifactsDirectory: `/repo/${REAL_PLANS}`,
      }),
    ).toBe(agentPresenceFilePathOf({ workingDirectory: '/repo', artifactsDirectory: REAL_PLANS }))
  })

  it('gives the test data a record of its own', () => {
    expect(
      agentPresenceFilePathOf({
        workingDirectory: '/repo',
        artifactsDirectory: 'tools/software-factory-v1/.test-sandbox/artifacts/planning/PRDs',
      }),
    ).not.toBe(
      agentPresenceFilePathOf({ workingDirectory: '/repo', artifactsDirectory: REAL_PLANS }),
    )
  })
})
