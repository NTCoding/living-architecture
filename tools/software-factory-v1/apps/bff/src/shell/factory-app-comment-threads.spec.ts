import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'
const THREAD = 'T-01'

const threadSchema = z.object({ id: z.string(), status: z.string() })

describe('GET /api/epics/:slug/threads', () => {
  it('returns the threads of the epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`)

    expect(response.status).toBe(200)
    expect(await response.json()).toHaveLength(4)
  })

  it('returns only the threads of the document type in the query', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads?docType=architecture`)

    expect(await response.json()).toStrictEqual([])
  })

  it('returns an empty list for an unknown epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/threads')

    expect(await response.json()).toStrictEqual([])
  })
})

describe('POST /api/epics/:slug/threads', () => {
  it('creates an open thread on a planning document', async () => {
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

  it('returns 400 for a thread without an anchor', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`, {
      method: 'POST',
      body: JSON.stringify({ docType: 'prd', body: 'No anchor here.' }),
    })

    expect(response.status).toBe(400)
  })
})

describe('POST /api/epics/:slug/threads/:threadId/replies', () => {
  it('returns the thread of the reply', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Agreed.' }),
    })

    expect(response.status).toBe(200)
    const thread = await parseJsonBody(threadSchema, response)
    expect(thread.id).toBe(THREAD)
  })

  it('returns 200 when the agent replies to an open thread', async () => {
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

  it('returns 400 for a reply without a body', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: '' }),
    })

    expect(response.status).toBe(400)
  })

  it('returns 404 for a reply to an unknown thread', async () => {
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
})

describe('POST /api/epics/:slug/threads/:threadId/resolve', () => {
  it('resolves an open thread', async () => {
    const { running } = await openFactoryFixture()

    const resolved = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, {
      method: 'POST',
    })

    expect((await parseJsonBody(threadSchema, resolved)).status).toBe('resolved')
  })

  it('returns 404 for an unknown thread', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/resolve`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('returns 404 for an unknown epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/threads/T-01/resolve', {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })
})

describe('POST /api/epics/:slug/threads/:threadId/reopen', () => {
  it('reopens a resolved thread', async () => {
    const { running } = await openFactoryFixture()

    await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, {
      method: 'POST',
    })
    const reopened = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/reopen`, {
      method: 'POST',
    })

    expect((await parseJsonBody(threadSchema, reopened)).status).toBe('open')
  })

  it('returns 404 for an unknown thread', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/reopen`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })
})
