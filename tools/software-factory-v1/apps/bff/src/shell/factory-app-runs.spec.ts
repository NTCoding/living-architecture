import { describe, expect, it } from 'vitest'
import { openFactoryFixture } from './__fixtures__/factory-fixture'

describe('GET /api/runs', () => {
  it('serves no runs while the telemetry database is missing', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/runs')

    expect(response.status).toBe(200)
    expect(await response.json()).toStrictEqual([])
  })
})

describe('GET /api/runs/:runId/:detail', () => {
  it.each(['spans', 'tool-calls', 'transcripts'])(
    'answers the %s of an unknown run with 404',
    async (detail) => {
      const { running } = await openFactoryFixture()

      const response = await running.app.request(`/api/runs/issue-999-1/${detail}`)

      expect(response.status).toBe(404)
    },
  )

  it('answers an empty run id with 400', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/runs/%20/spans')

    expect(response.status).toBe(400)
  })
})
