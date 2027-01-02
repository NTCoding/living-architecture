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

const epicSchema = z.object({ slug: z.string(), stage: z.string() })

const documentSchema = z.object({ revision: z.string(), markdown: z.string() })

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

async function resolveEveryThread(running: FactoryFixture['running']): Promise<void> {
  for (const threadId of ['T-01', 'T-02', 'T-04']) {
    await running.app.request(`/api/epics/${EPIC}/threads/${threadId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
  }
}

async function readPrd(
  running: FactoryFixture['running'],
): Promise<z.infer<typeof documentSchema>> {
  return parseJsonBody(documentSchema, await running.app.request(`/api/epics/${EPIC}/docs/prd`))
}

async function fixture(): Promise<FactoryFixture> {
  const created = await createFactoryFixture()
  fixtures.push(created)
  return created
}

afterEach(() => {
  fixtures.splice(0).forEach(removeFactoryFixture)
})

describe('POST /api/epics/:slug/stage with the action approve-draft', () => {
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
    await resolveEveryThread(running)
    const read = await readPrd(running)

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft', readRevision: read.revision }),
    })

    expect(response.status).toBe(200)
    expect((await parseJsonBody(epicSchema, response)).stage).toBe('architecture')
  })

  it('refuses to approve a document that changed after the person opened it', async () => {
    const { running } = await fixture()
    await resolveEveryThread(running)
    const read = await readPrd(running)
    await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: `${read.markdown}\n\nA line the person never saw.`,
        expectedRevision: read.revision,
      }),
    })

    const response = await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft', readRevision: read.revision }),
    })

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error).toStrictEqual({
      code: 'conflict',
      message:
        'The Product Requirements Document changed after you opened it. Read the new version, then approve it.',
    })
  })
})
