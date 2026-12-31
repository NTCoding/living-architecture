import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'
const THREAD = 'T-01'

const threadSchema = z.object({ id: z.string(), status: z.string() })

describe('createFactoryApp comment thread routes', () => {
  it('lists the threads of an epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`)

    expect(response.status).toBe(200)
    expect(await response.json()).toHaveLength(2)
  })

  it('filters the threads by document type', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads?docType=architecture`)

    expect(await response.json()).toStrictEqual([])
  })

  it('creates a thread on a planning document', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`, {
      method: 'POST',
      body: JSON.stringify({
        docType: 'prd',
        anchor: { quote: 'Product Decision', prefix: '', suffix: '', headingPath: '2' },
        body: 'Is this the right heading?',
      }),
    })

    expect(response.status).toBe(200)
    expect((await parseJsonBody(threadSchema, response)).status).toBe('open')
  })

  it('answers a thread without an anchor with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`, {
      method: 'POST',
      body: JSON.stringify({ docType: 'prd', body: 'No anchor here.' }),
    })

    expect(response.status).toBe(400)
  })

  it('replies to a thread', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Agreed.' }),
    })

    expect(response.status).toBe(200)
    const thread = await parseJsonBody(threadSchema, response)
    expect(thread.id).toBe(THREAD)
  })

  it('accepts a reply from the agent', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Updated based on your comment.', author: 'agent' }),
    })

    expect(response.status).toBe(200)
  })

  it('queues no agent work when the agent replies to a thread', async () => {
    const { running } = await openFactoryFixture()

    await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Updated based on your comment.', author: 'agent' }),
    })

    const wait = await running.app.request(`/api/agent/wait?epic=${EPIC}&timeoutMs=30`)
    expect(await wait.json()).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('answers a reply without a body with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: '' }),
    })

    expect(response.status).toBe(400)
  })

  it('answers a reply to an unknown thread with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Anybody there?' }),
    })

    expect(response.status).toBe(404)
  })

  it('returns 409 when the agent replies to a resolved thread', async () => {
    const { running } = await openFactoryFixture()
    await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, { method: 'POST' })

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Updated based on your comment.', author: 'agent' }),
    })

    expect(response.status).toBe(409)
  })

  it('resolves an open comment thread', async () => {
    const { running } = await openFactoryFixture()

    const resolved = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, {
      method: 'POST',
    })

    expect((await parseJsonBody(threadSchema, resolved)).status).toBe('resolved')
  })

  it('reopens a resolved comment thread', async () => {
    const { running } = await openFactoryFixture()

    await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, {
      method: 'POST',
    })
    const reopened = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/reopen`, {
      method: 'POST',
    })

    expect((await parseJsonBody(threadSchema, reopened)).status).toBe('open')
  })

  it('answers a resolve of an unknown thread with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/resolve`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('answers a reopen of an unknown thread with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/reopen`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('answers a thread list of an unknown epic with an empty list', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/threads')

    expect(await response.json()).toStrictEqual([])
  })

  it('answers a resolve of a thread of an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/threads/T-01/resolve', {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })
})
