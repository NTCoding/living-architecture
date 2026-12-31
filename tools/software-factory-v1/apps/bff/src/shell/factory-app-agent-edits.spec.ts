import { describe, expect, it } from 'vitest'
import { openFactoryFixture } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'
const NOTICE = 'E-01'

describe('createFactoryApp agent edit routes', () => {
  it('answers the acknowledgement of an agent edit notice with 200', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(
      `/api/epics/${EPIC}/agent-edits/${NOTICE}/acknowledge`,
      { method: 'POST' },
    )

    expect(response.status).toBe(200)
  })

  it('answers an unknown agent edit notice with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/agent-edits/E-99/acknowledge`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('answers an agent edit of an unknown epic with 404', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(
      '/api/epics/no-such-epic/agent-edits/E-01/acknowledge',
      {
        method: 'POST',
      },
    )

    expect(response.status).toBe(404)
  })
})
