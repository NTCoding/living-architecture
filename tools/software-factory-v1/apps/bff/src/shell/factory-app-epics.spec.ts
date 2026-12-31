import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

const workspaceSchema = z.object({
  epic: z.object({ slug: z.string() }),
  threads: z.array(z.object({ id: z.string() })),
  agentEdits: z.array(z.object({ id: z.string() })),
})

const epicSchema = z.object({ slug: z.string(), stage: z.string() })

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

describe('createFactoryApp epic routes', () => {
  it('serves the workspace of an epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}`)

    expect(response.status).toBe(200)
    const workspace = await parseJsonBody(workspaceSchema, response)
    expect(workspace.epic.slug).toBe(EPIC)
    expect(workspace.threads.map((thread) => thread.id)).toStrictEqual(['T-01', 'T-02'])
    expect(workspace.agentEdits.map((notice) => notice.id)).toStrictEqual(['E-01'])
  })

  it('answers an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic')

    expect(response.status).toBe(404)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('not-found')
  })

  it('answers a new epic with a slug made from its title', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Epic', summary: 'A brand new epic.' }),
    })

    expect(response.status).toBe(200)
    expect((await parseJsonBody(epicSchema, response)).slug).toBe('new-epic')
  })

  it('answers a duplicate epic with 409', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Epic', summary: 'A brand new epic.', slug: EPIC }),
    })

    expect(response.status).toBe(409)
  })

  it('answers a malformed create epic body with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: '' }),
    })

    expect(response.status).toBe(400)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('invalid-body')
  })

  it('answers a create epic without a JSON body with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', { method: 'POST' })

    expect(response.status).toBe(400)
  })

  it('answers the approval of a stage with an open comment thread with 409', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect(response.status).toBe(409)
  })

  it('moves an epic to the next stage when the current one is approved', async () => {
    const { running } = await openFactoryFixture()

    for (const threadId of ['T-01', 'T-02']) {
      await running.app.request(`/api/epics/${EPIC}/threads/${threadId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    }
    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect(response.status).toBe(200)
    expect((await parseJsonBody(epicSchema, response)).stage).toBe('architecture')
  })

  it('answers the shipping of an epic that is still being planned with 409', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/eclair-filters/stage', {
      method: 'POST',
      body: JSON.stringify({ action: 'ship' }),
    })

    expect(response.status).toBe(409)
  })

  it('answers an unknown epic stage change with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/stage', {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect(response.status).toBe(404)
  })

  it('answers a stage change with an unknown action with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'rewind-everything' }),
    })

    expect(response.status).toBe(400)
  })
})
