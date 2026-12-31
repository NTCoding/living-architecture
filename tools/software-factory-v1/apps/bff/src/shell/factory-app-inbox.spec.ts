import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const inboxSchema = z.object({ items: z.array(z.unknown()) })

describe('createFactoryApp inbox route', () => {
  it('serves the items that wait on the director', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/inbox')

    expect(response.status).toBe(200)
    expect((await parseJsonBody(inboxSchema, response)).items.length).toBeGreaterThan(0)
  })
})
