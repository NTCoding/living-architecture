import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { openFactoryFixture } from './__fixtures__/factory-fixture'
import { createFactoryApp } from './factory-app'

describe('createFactoryApp runtime route', () => {
  it('reports a sandbox when the issue tracker is the fixture', async () => {
    const created = await openFactoryFixture(true)

    const sandboxResponse = await created.running.app.request('/api/runtime')

    expect(sandboxResponse.status).toBe(200)
    expect(await sandboxResponse.json()).toStrictEqual({
      environment: 'sandbox',
      readOnly: true,
      agentMode: 'connected',
      agentLastSeenAt: null,
    })
  })

  it('reports a repository when the issue tracker is GitHub', async () => {
    const created = await openFactoryFixture(true)
    const repoRunning = createFactoryApp({ ...created.options, issueTracker: 'github' })
    try {
      const repoResponse = await repoRunning.app.request('/api/runtime')
      expect(repoResponse.status).toBe(200)
      expect(await repoResponse.json()).toStrictEqual({
        environment: 'repository',
        readOnly: true,
        agentMode: 'connected',
        agentLastSeenAt: null,
      })
    } finally {
      repoRunning.watcher.stop()
    }
  })

  it('reports the agent mode the factory was started with', async () => {
    const created = await openFactoryFixture()
    const piRun = createFactoryApp({ ...created.options, agentMode: 'pi' })
    try {
      const response = await piRun.app.request('/api/runtime')

      expect(await response.json()).toStrictEqual({
        environment: 'sandbox',
        readOnly: false,
        agentMode: 'pi',
        agentLastSeenAt: null,
      })
    } finally {
      piRun.watcher.stop()
    }
  })

  it('reports when the agent was last seen', async () => {
    const created = await openFactoryFixture()
    writeFileSync(
      created.agentPresenceFilePath,
      JSON.stringify({ lastSeenAt: '2026-12-05T23:14:07.000Z' }),
    )

    const response = await created.running.app.request('/api/runtime')

    expect(await response.json()).toStrictEqual({
      environment: 'sandbox',
      readOnly: false,
      agentMode: 'connected',
      agentLastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })
})
