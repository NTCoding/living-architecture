import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

const workspaceSchema = z.object({
  agentRequests: z.array(z.object({ job: z.string(), stage: z.string() })),
})

describe('createFactoryApp notify agent route', () => {
  it('shows the request in the workspace once the person notified the agent', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/notify-agent`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'prd' }),
    })

    expect(response.status).toBe(200)
    const workspace = await parseJsonBody(
      workspaceSchema,
      await running.app.request(`/api/epics/${EPIC}`),
    )
    expect(workspace.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
  })

  it('answers a notification about an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/notify-agent', {
      method: 'POST',
      body: JSON.stringify({ stage: 'prd' }),
    })

    expect(response.status).toBe(404)
  })

  it('answers a notification about an unknown stage with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/notify-agent`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'not-a-stage' }),
    })

    expect(response.status).toBe(400)
  })
})
