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

describe('GET /api/epics/:slug', () => {
  it('returns the epic with its threads and agent edits', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}`)

    expect(response.status).toBe(200)
    const workspace = await parseJsonBody(workspaceSchema, response)
    expect(workspace.epic.slug).toBe(EPIC)
    expect(workspace.threads.map((thread) => thread.id)).toStrictEqual([
      'T-01',
      'T-02',
      'T-03',
      'T-04',
    ])
    expect(workspace.agentEdits.map((notice) => notice.id)).toStrictEqual(['E-01'])
  })

  it('returns 404 for an unknown epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic')

    expect(response.status).toBe(404)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('not-found')
  })
})

describe('POST /api/epics', () => {
  it('creates an epic with a slug made from its title', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Epic', summary: 'A brand new epic.' }),
    })

    expect(response.status).toBe(200)
    expect((await parseJsonBody(epicSchema, response)).slug).toBe('new-epic')
  })

  it('returns 409 for a slug that another epic already has', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Epic', summary: 'A brand new epic.', slug: EPIC }),
    })

    expect(response.status).toBe(409)
  })

  it('returns 400 for an epic without a title', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: '' }),
    })

    expect(response.status).toBe(400)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('invalid-body')
  })

  it('returns 400 for a request without a JSON body', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics', { method: 'POST' })

    expect(response.status).toBe(400)
  })
})

describe('POST /api/epics/:slug/stage', () => {
  it('returns 409 when an epic that is still being planned is shipped', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/eclair-filters/stage', {
      method: 'POST',
      body: JSON.stringify({ action: 'ship' }),
    })

    expect(response.status).toBe(409)
  })

  it('returns 404 for an unknown epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/stage', {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect(response.status).toBe(404)
  })

  it('returns 400 for an unknown action', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'rewind-everything' }),
    })

    expect(response.status).toBe(400)
  })
})
