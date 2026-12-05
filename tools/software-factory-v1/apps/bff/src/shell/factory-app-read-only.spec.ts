import { afterEach, describe, expect, it } from 'vitest'
import {
  createFactoryFixture,
  parseJsonBody,
  removeFactoryFixture,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'
import { z } from 'zod'

const fixtures: FactoryFixture[] = []

const EPIC = 'software-factory-ux'
const readOnlyErrorSchema = z.object({ error: z.object({ code: z.string() }) })

async function fixture(): Promise<FactoryFixture> {
  const created = await createFactoryFixture(true)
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

describe('createFactoryApp read-only mode', () => {
  it('refuses to create an epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request('/api/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'Blocked Epic', summary: 'Should not be created.' }),
    })

    expect(response.status).toBe(409)
    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to change the stage of an epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft' }),
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to write a planning document', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Blocked', expectedRevision: 'any' }),
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to create a comment thread', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads`, {
      method: 'POST',
      body: JSON.stringify({ docType: 'prd', anchor: {}, body: 'Blocked.' }),
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to reply to a comment thread', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-01/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Blocked.' }),
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to resolve a comment thread', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-01/resolve`, {
      method: 'POST',
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to reopen a comment thread', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/threads/T-01/reopen`, {
      method: 'POST',
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to acknowledge an agent edit', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/agent-edits/E-01/acknowledge`, {
      method: 'POST',
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('refuses to notify the agent', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/notify-agent`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'prd' }),
    })

    expect((await parseJsonBody(readOnlyErrorSchema, response)).error.code).toBe('read-only')
  })

  it('continues serving read-only board endpoints', async () => {
    const { running } = await fixture()

    const board = await running.app.request('/api/boards/all-epics')

    expect(board.status).toBe(200)
  })

  it('continues serving read-only document endpoints', async () => {
    const { running } = await fixture()

    const document = await running.app.request(`/api/epics/${EPIC}/docs/prd`)

    expect(document.status).toBe(200)
  })
})
