import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

const ticketsSchema = z.object({ epicSlug: z.string(), milestones: z.array(z.unknown()) })

describe('createFactoryApp milestone ticket route', () => {
  it('serves the milestone tickets of an epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/tickets`)

    expect(response.status).toBe(200)
    expect((await parseJsonBody(ticketsSchema, response)).epicSlug).toBe(EPIC)
  })

  it('answers the tickets of an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/epics/no-such-epic/tickets')

    expect(response.status).toBe(404)
  })
})
