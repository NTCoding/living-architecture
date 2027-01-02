import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { readRequiredParameter, readValidatedBody } from './http-requests'

const titleSchema = z.object({ title: z.string() })

function titleApp(): Hono {
  return new Hono().post('/epics', async (context) => {
    const body = await readValidatedBody(context, titleSchema)
    return body.valid ? context.json(body.value) : body.response
  })
}

describe('readValidatedBody', () => {
  it('returns a body that matches the schema', async () => {
    const response = await titleApp().request('/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 'Factory UX' }),
    })

    expect(await response.json()).toStrictEqual({ title: 'Factory UX' })
  })

  it('responds with the field that does not match the schema', async () => {
    const response = await titleApp().request('/epics', {
      method: 'POST',
      body: JSON.stringify({ title: 1 }),
    })

    expect(await response.json()).toStrictEqual({
      error: {
        code: 'invalid-body',
        message: 'title: Invalid input: expected string, received number',
      },
    })
  })

  it('responds with status 400 when the body is not JSON', async () => {
    const response = await titleApp().request('/epics', { method: 'POST', body: 'not json' })

    expect(response.status).toBe(400)
  })
})

describe('readRequiredParameter', () => {
  it('returns the parameter of the route', async () => {
    const app = new Hono().get('/epics/:slug', (context) =>
      context.json(readRequiredParameter(context, 'slug')),
    )

    const response = await app.request('/epics/factory-ux')

    expect(await response.json()).toStrictEqual({ found: true, value: 'factory-ux' })
  })

  it('responds with the parameter that the route does not have', async () => {
    const app = new Hono().get('/epics', (context) => {
      const slug = readRequiredParameter(context, 'slug')
      return slug.found ? context.json(slug.value) : slug.response
    })

    const response = await app.request('/epics')

    expect(response.status).toBe(400)
    expect(await response.json()).toStrictEqual({
      error: { code: 'missing-parameter', message: 'The route needs a slug.' },
    })
  })
})
