import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createFactoryFixture,
  parseJsonBody,
  removeFactoryFixture,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const THREADS = '/api/epics/software-factory-ux/threads'
const CLASHING_COMMENTS = ['First', 'Second', 'Third', 'Fourth', 'Fifth']

const threadsSchema = z.array(
  z.object({ messages: z.array(z.object({ body: z.string() })).min(1) }),
)

const refusalSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

const fixtures: FactoryFixture[] = []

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

describe('createFactoryApp comments posted at the same moment', () => {
  it('stores every comment it accepted and tells the author of every other one', async () => {
    const { running } = await fixture()

    const answers = await Promise.all(
      CLASHING_COMMENTS.map(async (body) => ({
        body,
        response: await running.app.request(THREADS, {
          method: 'POST',
          body: JSON.stringify({
            docType: 'prd',
            anchor: { quote: 'the', prefix: '', suffix: '', headingPath: 'Problem' },
            body,
          }),
        }),
      })),
    )

    const accepted = answers.filter(({ response }) => response.status === 200)
    const refused = answers.filter(({ response }) => response.status === 409)
    expect(accepted.length + refused.length).toBe(CLASHING_COMMENTS.length)

    const refusals = await Promise.all(
      refused.map(({ response }) => parseJsonBody(refusalSchema, response)),
    )
    expect(refusals.filter(({ error }) => error.code !== 'epic-changed')).toStrictEqual([])

    const stored = await parseJsonBody(threadsSchema, await running.app.request(THREADS))
    const storedBodies = stored.flatMap((thread) => thread.messages.map((message) => message.body))
    expect(CLASHING_COMMENTS.filter((body) => storedBodies.includes(body))).toStrictEqual(
      accepted.map(({ body }) => body),
    )
  })
})
