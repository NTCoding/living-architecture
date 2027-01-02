import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { refuseOtherSites } from './local-requests'

function statusOf(address: string, headers: Readonly<Record<string, string>>): Promise<number> {
  const app = new Hono().use('*', refuseOtherSites).post('/api/runs', (context) => context.json({}))
  return Promise.resolve(app.request(address, { method: 'POST', headers })).then(
    (response) => response.status,
  )
}

describe('refuseOtherSites', () => {
  it.each([
    { sender: 'a script without an origin', headers: {} },
    { sender: 'the page of the factory', headers: { origin: 'http://127.0.0.1:4848' } },
    { sender: 'the development server', headers: { origin: 'http://localhost:5173' } },
  ])('lets $sender through', async ({ headers }) => {
    expect(await statusOf('http://127.0.0.1:4848/api/runs', { ...headers })).toBe(200)
  })

  it.each(['https://example.com', 'null', 'http://localhost.example.com'])(
    'refuses a request that comes from %s',
    async (origin) => {
      expect(await statusOf('http://127.0.0.1:4848/api/runs', { origin })).toBe(403)
    },
  )

  it('refuses another host name that points to this computer', async () => {
    expect(await statusOf('http://example.com:4848/api/runs', {})).toBe(403)
  })
})
