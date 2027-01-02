import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  openFactoryFixture,
  parseJsonBody,
  saveCanonicalEpic,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'
const PLANNED_EPIC = 'role-check-incremental-cache'

const documentSchema = z.object({
  docType: z.string(),
  revision: z.string(),
  markdown: z.string(),
  status: z.string(),
})

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

async function readDocument(
  { running }: FactoryFixture,
  docType: string,
  epic = EPIC,
): Promise<z.infer<typeof documentSchema>> {
  return parseJsonBody(
    documentSchema,
    await running.app.request(`/api/epics/${epic}/docs/${docType}`),
  )
}

async function writeOnAStaleRevision({ running }: FactoryFixture): Promise<Response> {
  return running.app.request(`/api/epics/${EPIC}/docs/prd`, {
    method: 'PUT',
    body: JSON.stringify({ markdown: '# Stale', expectedRevision: 'stale-revision' }),
  })
}

async function approveThePrd(
  { running }: FactoryFixture,
  read: z.infer<typeof documentSchema>,
): Promise<void> {
  for (const threadId of ['T-01', 'T-02', 'T-04']) {
    await running.app.request(`/api/epics/${EPIC}/threads/${threadId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
  }
  await running.app.request(`/api/epics/${EPIC}/stage`, {
    method: 'POST',
    body: JSON.stringify({ action: 'approve-draft', readRevision: read.revision }),
  })
}

async function writeALateDraft(
  { running }: FactoryFixture,
  beforeTheApproval: z.infer<typeof documentSchema>,
): Promise<Response> {
  return running.app.request(`/api/epics/${EPIC}/docs/prd`, {
    method: 'PUT',
    body: JSON.stringify({
      markdown: `${beforeTheApproval.markdown}\n\nA line the agent wrote after the approval.`,
      expectedRevision: beforeTheApproval.revision,
      status: 'draft',
    }),
  })
}

describe('PUT /api/epics/:slug/docs/:docType', () => {
  it('answers a write on a stale revision with a 409 that names both revisions', async () => {
    const fixture = await openFactoryFixture()
    const read = await readDocument(fixture, 'prd')

    const response = await writeOnAStaleRevision(fixture)

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error).toStrictEqual({
      code: 'conflict',
      message: `Document revision conflict: expected 'stale-revision', actual '${read.revision}'.`,
    })
  })

  it('keeps the stored document when a write arrives on a stale revision', async () => {
    const fixture = await openFactoryFixture()
    const read = await readDocument(fixture, 'prd')

    await writeOnAStaleRevision(fixture)

    expect((await readDocument(fixture, 'prd')).markdown).toBe(read.markdown)
  })

  it('answers a draft that arrives after the approval with 409 not-draftable', async () => {
    const fixture = await openFactoryFixture()
    const read = await readDocument(fixture, 'prd')
    await approveThePrd(fixture, read)

    const response = await writeALateDraft(fixture, read)

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error).toStrictEqual({
      code: 'not-draftable',
      message: "The 'prd' document is approved, so it cannot be written as a draft again.",
    })
  })

  it('keeps the approved document when a draft arrives after the approval', async () => {
    const fixture = await openFactoryFixture()
    const read = await readDocument(fixture, 'prd')
    await approveThePrd(fixture, read)

    await writeALateDraft(fixture, read)

    const stored = await readDocument(fixture, 'prd')
    expect({ markdown: stored.markdown, status: stored.status }).toStrictEqual({
      markdown: read.markdown,
      status: 'approved',
    })
  })

  it('stores a ticket reference added to an approved delivery document', async () => {
    const fixture = await openFactoryFixture()
    await saveCanonicalEpic(fixture.artifactsDirectory, PLANNED_EPIC)
    const { running } = fixture
    const read = await readDocument(fixture, 'delivery', PLANNED_EPIC)
    const approval = await running.app.request(`/api/epics/${PLANNED_EPIC}/docs/delivery`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: read.markdown,
        expectedRevision: read.revision,
        status: 'approved',
      }),
    })
    expect(approval.status).toBe(200)
    const approved = await readDocument(fixture, 'delivery', PLANNED_EPIC)

    const response = await running.app.request(`/api/epics/${PLANNED_EPIC}/docs/delivery`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: `${approved.markdown}\n\n- Delivery issue: #517`,
        expectedRevision: approved.revision,
        status: 'approved',
      }),
    })

    expect(response.status).toBe(200)
    const stored = await readDocument(fixture, 'delivery', PLANNED_EPIC)
    expect({ status: stored.status, refers: stored.markdown.includes('#517') }).toStrictEqual({
      status: 'approved',
      refers: true,
    })
  })
})
