import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

const documentSchema = z.object({
  docType: z.string(),
  revision: z.string(),
  markdown: z.string(),
  status: z.string(),
})

const writtenDocumentSchema = z.object({
  status: z.literal('saved'),
  document: z.object({ revision: z.string() }),
  detachedThreadIds: z.array(z.string()),
})

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

describe('createFactoryApp planning document routes', () => {
  it('serves a planning document', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`)

    expect(response.status).toBe(200)
    expect((await parseJsonBody(documentSchema, response)).docType).toBe('prd')
  })

  it('answers an unknown document type with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/novel`)

    expect(response.status).toBe(404)
  })

  it('answers a document of an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/docs/prd')

    expect(response.status).toBe(404)
  })

  it('answers a document write with the new revision', async () => {
    const { running } = await openFactoryFixture()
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
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Stale', expectedRevision: 'stale-revision' }),
    })

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('conflict')
  })

  it('answers a document write without a revision with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Missing revision' }),
    })

    expect(response.status).toBe(400)
  })

  it('answers a document write on an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/docs/prd', {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Nowhere', expectedRevision: 'any' }),
    })

    expect(response.status).toBe(404)
  })

  it('answers a document write on an unknown document type with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/novel`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Novel', expectedRevision: 'any' }),
    })

    expect(response.status).toBe(404)
  })

  it('stores the document as approved when the write asks for the status approved', async () => {
    const { running } = await openFactoryFixture()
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
    const stored = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )
    expect(stored.status).toBe('approved')
  })
})
