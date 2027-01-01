import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  openFactoryFixture,
  parseJsonBody,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'
const planSchema = z.object({ status: z.string() })
const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

function planOf({ running }: FactoryFixture, epicSlug = EPIC, method = 'GET') {
  return running.app.request(`/api/epics/${epicSlug}/plan-on-github`, { method })
}

describe('GET /api/epics/:slug/plan-on-github', () => {
  it('returns the status missing for a plan that is not on GitHub', async () => {
    const response = await planOf(await openFactoryFixture())

    expect(response.status).toBe(200)
    expect(await parseJsonBody(planSchema, response)).toStrictEqual({ status: 'missing' })
  })
})

describe('POST /api/epics/:slug/plan-on-github', () => {
  it('puts the plan of an epic in a pull request', async () => {
    const fixture = await openFactoryFixture()

    const stored = await planOf(fixture, EPIC, 'POST')

    expect(stored.status).toBe(200)
    expect(await parseJsonBody(planSchema, await planOf(fixture))).toStrictEqual({
      status: 'in-pull-request',
    })
  })

  it('returns 404 for an unknown epic', async () => {
    const response = await planOf(await openFactoryFixture(), 'no-such-epic', 'POST')

    expect(response.status).toBe(404)
  })

  it('returns the error read-only in read only mode', async () => {
    const response = await planOf(await openFactoryFixture(true), EPIC, 'POST')

    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('read-only')
  })
})
