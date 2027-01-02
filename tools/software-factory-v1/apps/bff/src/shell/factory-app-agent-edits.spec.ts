import { describe, expect, it } from 'vitest'
import { openFactoryFixture } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'
const NOTICE = 'E-01'

describe('POST /api/epics/:slug/agent-edits/:noticeId/acknowledge', () => {
  it('returns 200 for an agent edit of the epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(
      `/api/epics/${EPIC}/agent-edits/${NOTICE}/acknowledge`,
      { method: 'POST' },
    )

    expect(response.status).toBe(200)
  })

  it('returns 404 for an unknown agent edit', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request(`/api/epics/${EPIC}/agent-edits/E-99/acknowledge`, {
      method: 'POST',
    })

    expect(response.status).toBe(404)
  })

  it('returns 404 for an unknown epic', async () => {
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
