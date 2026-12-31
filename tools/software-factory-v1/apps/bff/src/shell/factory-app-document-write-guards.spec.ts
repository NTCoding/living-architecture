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

const documentSchema = z.object({
  docType: z.string(),
  revision: z.string(),
  markdown: z.string(),
  status: z.string(),
})

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

async function fixture(): Promise<FactoryFixture> {
  const created = await createFactoryFixture()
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

describe('createFactoryApp document write guards', () => {
  it('returns 409 conflict with current revision preserving stored document on stale write', async () => {
    const { running } = await fixture()
    const read = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )

    const response = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({ markdown: '# Stale', expectedRevision: 'stale-revision' }),
    })

    expect(response.status).toBe(409)
    const { error } = await parseJsonBody(errorSchema, response)
    expect(error.code).toBe('conflict')
    expect(error.message).toBe(
      `Document revision conflict: expected 'stale-revision', actual '${read.revision}'.`,
    )
    const afterConflict = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )
    expect(afterConflict.markdown).toBe(read.markdown)
  })

  it('refuses a draft the agent finishes writing after the person approved the stage', async () => {
    const { running } = await fixture()
    const read = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )
    for (const threadId of ['T-01', 'T-02']) {
      await running.app.request(`/api/epics/${EPIC}/threads/${threadId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    }
    await running.app.request(`/api/epics/${EPIC}/stage`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve-draft', readRevision: read.revision }),
    })

    const late = await running.app.request(`/api/epics/${EPIC}/docs/prd`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: `${read.markdown}\n\nA line the agent wrote after the approval.`,
        expectedRevision: read.revision,
        status: 'draft',
      }),
    })

    const { error } = await parseJsonBody(errorSchema, late)
    expect({ status: late.status, error }).toStrictEqual({
      status: 409,
      error: {
        code: 'not-draftable',
        message: "The 'prd' document is approved, so it cannot be written as a draft again.",
      },
    })
    const afterApproval = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/prd`),
    )
    expect({ markdown: afterApproval.markdown, status: afterApproval.status }).toStrictEqual({
      markdown: read.markdown,
      status: 'approved',
    })
  })

  it('accepts the ticket references an approved delivery document is given back', async () => {
    const { running } = await fixture()
    const read = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/delivery`),
    )
    const approved = await running.app.request(`/api/epics/${EPIC}/docs/delivery`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: read.markdown,
        expectedRevision: read.revision,
        status: 'approved',
      }),
    })
    expect(approved.status).toBe(200)
    const rewritten = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/delivery`),
    )

    const response = await running.app.request(`/api/epics/${EPIC}/docs/delivery`, {
      method: 'PUT',
      body: JSON.stringify({
        markdown: `${rewritten.markdown}\n\n- Delivery issue: #501`,
        expectedRevision: rewritten.revision,
        status: 'approved',
      }),
    })

    expect(response.status).toBe(200)
    const afterTicketReference = await parseJsonBody(
      documentSchema,
      await running.app.request(`/api/epics/${EPIC}/docs/delivery`),
    )
    expect({
      status: afterTicketReference.status,
      refers: afterTicketReference.markdown.includes('#501'),
    }).toStrictEqual({ status: 'approved', refers: true })
  })
})
