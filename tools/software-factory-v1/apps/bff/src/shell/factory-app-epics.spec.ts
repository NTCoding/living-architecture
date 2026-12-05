import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createFactoryFixture,
  parseJsonBody,
  removeFactoryFixture,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const fixtures: FactoryFixture[] = []

const EPIC = 'software-factory-ux'
const THREAD = 'T-01'
const NOTICE = 'E-01'

const workspaceSchema = z.object({
  epic: z.object({ slug: z.string() }),
  documents: z.array(z.object({ docType: z.string(), revision: z.string() })),
  threads: z.array(z.object({ id: z.string() })),
  agentEdits: z.array(z.object({ id: z.string() })),
  agentRequests: z.array(z.object({ job: z.string(), stage: z.string() })),
})

const epicSchema = z.object({ slug: z.string(), stage: z.string() })

const documentSchema = z.object({
  docType: z.string(),
  revision: z.string(),
  markdown: z.string(),
})

const writtenDocumentSchema = z.object({
  status: z.literal('saved'),
  document: z.object({ revision: z.string() }),
  detachedThreadIds: z.array(z.string()),
})

const threadSchema = z.object({ id: z.string(), status: z.string() })

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

const ticketsSchema = z.object({ epicSlug: z.string(), milestones: z.array(z.unknown()) })

async function fixture(readOnly = false): Promise<FactoryFixture> {
  const created = await createFactoryFixture(readOnly)
  fixtures.push(created)
  return created
}

afterEach(() => {
  const last = fixtures.pop()
  if (last === undefined) {
    return
  }
  removeFactoryFixture(last)
})

describe('createFactoryApp epic routes', () => {
  it('serves the workspace of an epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}`)

    expect(response.status).toBe(200)
    const workspace = await parseJsonBody(workspaceSchema, response)
    expect(workspace.epic.slug).toBe(EPIC)
    expect(workspace.threads.map((thread) => thread.id)).toStrictEqual(['T-01', 'T-02'])
    expect(workspace.agentEdits.map((notice) => notice.id)).toStrictEqual(['E-01'])
  })

  it('answers an unknown epic with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic')

    expect(response.status).toBe(404)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('not-found')
  })

  it('creates an epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Epic', summary: 'A brand new epic.' }),
    })

    expect(response.status).toBe(200)
    expect((await parseJsonBody(epicSchema, response)).slug).toBe('new-epic')
  })

  it('answers a duplicate epic with 409', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Epic', summary: 'A brand new epic.', slug: EPIC }),
    })

    expect(response.status).toBe(409)
  })

  it('answers a malformed create epic body with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: '' }),
    })

    expect(response.status).toBe(400)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('invalid-body')
  })

  it('answers a create epic without a JSON body with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics', { method: 'POST' })

    expect(response.status).toBe(400)
  })

  it('refuses to approve a stage while a comment thread is open', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect(response.status).toBe(409)
  })

  it('approves the current stage of an epic once its threads are resolved', async () => {
    const { running } = await fixture()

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

  it('answers a stage that cannot be approved with 409', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/eclair-filters/stage', {
      method: 'POST',
      body: JSON.stringify({ action: 'ship' }),
    })

    expect(response.status).toBe(409)
  })

  it('answers an unknown epic stage change with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic/stage', {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect(response.status).toBe(404)
  })

  it('answers a stage change with an unknown action with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'rewind-everything' }),
    })

    expect(response.status).toBe(400)
  })
})

describe('createFactoryApp planning document routes', () => {
  it('serves a planning document', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`)

    expect(response.status).toBe(200)
    expect((await parseJsonBody(documentSchema, response)).docType).toBe('prd')
  })

  it('answers an unknown document type with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/novel`)

    expect(response.status).toBe(404)
  })

  it('answers a document of an unknown epic with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic/docs/prd')

    expect(response.status).toBe(404)
  })

  it('writes a planning document', async () => {
    const { running } = await fixture()
    const read = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: `${read.markdown}\n\nOne more paragraph.`,
        expectedRevision: read.revision,
      }),
    })

    expect(response.status).toBe(200)
    const written = await parseJsonBody(writtenDocumentSchema, response)
    expect(written.document.revision).not.toBe(read.revision)
  })

  it('answers a stale document revision with 409', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Stale', expectedRevision: 'stale-revision' }),
    })

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('conflict')
  })

  it('answers a document write without a revision with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Missing revision' }),
    })

    expect(response.status).toBe(400)
  })

  it('answers a document write on an unknown epic with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic/docs/prd', {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Nowhere', expectedRevision: 'any' }),
    })

    expect(response.status).toBe(404)
  })

  it('answers a document write on an unknown document type with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/novel`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Novel', expectedRevision: 'any' }),
    })

    expect(response.status).toBe(404)
  })

  it('serves a document with a status', async () => {
    const { running } = await fixture()
    const read = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: read.markdown,
        expectedRevision: read.revision,
        status: 'approved',
      }),
    })

    expect(response.status).toBe(200)
  })
})

describe('createFactoryApp comment thread routes', () => {
  it('lists the threads of an epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`)

    expect(response.status).toBe(200)
    expect(await response.json()).toHaveLength(2)
  })

  it('filters the threads by document type', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads?docType=architecture`)

    expect(await response.json()).toStrictEqual([])
  })

  it('creates a thread on a planning document', async () => {
    const { running } = await fixture()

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
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`, {
      method: 'POST',
      body: JSON.stringify({ docType: 'prd', body: 'No anchor here.' }),
    })

    expect(response.status).toBe(400)
  })

  it('replies to a thread', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Agreed.' }),
    })

    expect(response.status).toBe(200)
    const thread = await parseJsonBody(threadSchema, response)
    expect(thread.id).toBe(THREAD)
  })

  it('answers a reply without a body with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: '' }),
    })

    expect(response.status).toBe(400)
  })

  it('answers a reply to an unknown thread with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Anybody there?' }),
    })

    expect(response.status).toBe(404)
  })

  it('resolves an open comment thread', async () => {
    const { running } = await fixture()

    const resolved = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, {
      method: 'POST',
    })

    expect((await parseJsonBody(threadSchema, resolved)).status).toBe('resolved')
  })

  it('reopens a resolved comment thread', async () => {
    const { running } = await fixture()

    await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/resolve`, {
      method: 'POST',
    })
    const reopened = await running.app.request(`/api/epics/${EPIC}/threads/${THREAD}/reopen`, {
      method: 'POST',
    })

    expect((await parseJsonBody(threadSchema, reopened)).status).toBe('open')
  })

  it('answers a resolve of an unknown thread with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/resolve`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('answers a reopen of an unknown thread with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-99/reopen`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })
})

describe('createFactoryApp agent edit routes', () => {
  it('answers the tickets of an unknown epic with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic/tickets')

    expect(response.status).toBe(404)
  })

  it('answers a thread list of an unknown epic with an empty list', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic/threads')

    expect(await response.json()).toStrictEqual([])
  })

  it('acknowledges an agent edit notice', async () => {
    const { running } = await fixture()

    const response = await running.app.request(
      `/api/epics/${EPIC}/agent-edits/${NOTICE}/acknowledge`,
      { method: 'POST' },
    )

    expect(response.status).toBe(200)
  })

  it('answers an unknown agent edit notice with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/agent-edits/E-99/acknowledge`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('answers an agent edit of an unknown epic with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(
      '/api/epics/no-such-epic/agent-edits/E-01/acknowledge',
      {
        method: 'POST',
      },
    )

    expect(response.status).toBe(404)
  })

  it('answers a resolve of a thread of an unknown epic with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics/no-such-epic/threads/T-01/resolve', {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('serves the milestone tickets of an epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/tickets`)

    expect(response.status).toBe(200)
    expect((await parseJsonBody(ticketsSchema, response)).epicSlug).toBe(EPIC)
  })

  it('queues an agent-notified request visible on workspace reads', async () => {
    const { running } = await fixture()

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

    const missing = await running.app.request('/api/epics/no-such-epic/notify-agent', {
      method: 'POST',
      body: JSON.stringify({ stage: 'prd' }),
    })
    expect(missing.status).toBe(404)

    const badBody = await running.app.request(`/api/epics/${EPIC}/notify-agent`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'not-a-stage' }),
    })
    expect(badBody.status).toBe(400)
  })
})
