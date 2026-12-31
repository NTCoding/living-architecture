import { describe, expect, it } from 'vitest'
import { openFactoryFixture, type FactoryFixture } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

async function notifyTheAgent({ running }: FactoryFixture): Promise<Response> {
  return running.app.request(`/api/epics/${EPIC}/notify-agent`, {
    method: 'POST',
    body: JSON.stringify({ stage: 'prd' }),
  })
}

async function completeTheRequest(
  { running }: FactoryFixture,
  epicSlug: string = EPIC,
): Promise<Response> {
  return running.app.request(`/api/epics/${epicSlug}/agent-requests/complete`, {
    method: 'POST',
    body: JSON.stringify({ job: 'agent-notified', stage: 'prd' }),
  })
}

describe('createFactoryApp agent request completion route', () => {
  it('answers with no requests once the only request is completed', async () => {
    const fixture = await openFactoryFixture()
    await notifyTheAgent(fixture)

    const response = await completeTheRequest(fixture)

    expect(response.status).toBe(200)
    expect(await response.json()).toStrictEqual({ agentRequests: [] })
  })

  it('offers the agent no work once the only request is completed', async () => {
    const fixture = await openFactoryFixture()
    await notifyTheAgent(fixture)

    await completeTheRequest(fixture)

    const wait = await fixture.running.app.request(`/api/agent/wait?epic=${EPIC}&timeoutMs=30`)
    expect(await wait.json()).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('answers a request that was completed before with 409 nothing-to-complete', async () => {
    const fixture = await openFactoryFixture()
    await notifyTheAgent(fixture)
    await completeTheRequest(fixture)

    const response = await completeTheRequest(fixture)

    expect(response.status).toBe(409)
    expect(await response.json()).toStrictEqual({
      error: {
        code: 'nothing-to-complete',
        message:
          "Epic 'software-factory-ux' has no 'agent-notified' request waiting for stage 'prd', so the agent completed it already or never asked for it.",
      },
    })
  })

  it('answers the completion of a request with 409 when the server is read only', async () => {
    const fixture = await openFactoryFixture(true)

    const response = await completeTheRequest(fixture)

    expect(response.status).toBe(409)
  })

  it('answers the completion of a request of an unknown epic with 404', async () => {
    const fixture = await openFactoryFixture()

    const response = await completeTheRequest(fixture, 'missing-epic')

    expect(response.status).toBe(404)
  })
})
