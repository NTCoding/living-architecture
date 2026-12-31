import { describe, expect, it } from 'vitest'
import { openFactoryFixture, type FactoryFixture } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

const THE_NOTIFICATION = {
  epicSlug: EPIC,
  epicTitle: 'Software Factory UX',
  epicStage: 'prd',
  job: 'agent-notified',
  stage: 'prd',
}

async function notifyTheAgent({ running }: FactoryFixture): Promise<Response> {
  return running.app.request(`/api/epics/${EPIC}/notify-agent`, {
    method: 'POST',
    body: JSON.stringify({ stage: 'prd' }),
  })
}

describe('createFactoryApp agent wait route', () => {
  it('answers with the status timeout when no agent work arrives within timeoutMs', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/agent/wait?timeoutMs=30')

    expect(response.status).toBe(200)
    expect(await response.json()).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('answers an agent that is already waiting once the person notifies it', async () => {
    const fixture = await openFactoryFixture()
    const waiting = fixture.running.app.request(`/api/agent/wait?epic=${EPIC}`)

    await notifyTheAgent(fixture)

    expect(await (await waiting).json()).toStrictEqual({
      status: 'work-available',
      items: [THE_NOTIFICATION],
    })
  })

  it('answers with the work that was queued before the agent asked', async () => {
    const fixture = await openFactoryFixture()
    await notifyTheAgent(fixture)

    const response = await fixture.running.app.request(`/api/agent/wait?epic=${EPIC}`)

    expect(await response.json()).toStrictEqual({
      status: 'work-available',
      items: [THE_NOTIFICATION],
    })
  })

  it('answers a timeoutMs that is not a number with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/agent/wait?timeoutMs=abc')

    expect(response.status).toBe(400)
  })
})
