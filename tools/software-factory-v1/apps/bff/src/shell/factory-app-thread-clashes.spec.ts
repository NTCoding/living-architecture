import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  openFactoryFixture,
  parseJsonBody,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const THREADS = '/api/epics/software-factory-ux/threads'
const CLASHING_COMMENTS = ['First', 'Second', 'Third', 'Fourth', 'Fifth']

const threadsSchema = z.array(
  z.object({ messages: z.array(z.object({ body: z.string() })).min(1) }),
)

const refusalSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

interface CommentAnswer {
  readonly body: string
  readonly response: Response
}

async function postCommentsAtTheSameMoment({
  running,
}: FactoryFixture): Promise<readonly CommentAnswer[]> {
  return Promise.all(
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
}

describe('createFactoryApp comments posted at the same moment', () => {
  it('answers each comment with 200 or 409', async () => {
    const fixture = await openFactoryFixture()

    const answers = await postCommentsAtTheSameMoment(fixture)

    expect(
      answers.filter(({ response }) => response.status !== 200 && response.status !== 409),
    ).toStrictEqual([])
    expect(answers).toHaveLength(CLASHING_COMMENTS.length)
  })

  it('tells the author of a refused comment that the epic changed', async () => {
    const fixture = await openFactoryFixture()

    const answers = await postCommentsAtTheSameMoment(fixture)

    const refusals = await Promise.all(
      answers
        .filter(({ response }) => response.status === 409)
        .map(({ response }) => parseJsonBody(refusalSchema, response)),
    )
    expect(refusals.filter(({ error }) => error.code !== 'epic-changed')).toStrictEqual([])
  })

  it('stores the comments it accepted without the ones it refused', async () => {
    const fixture = await openFactoryFixture()

    const answers = await postCommentsAtTheSameMoment(fixture)

    const stored = await parseJsonBody(threadsSchema, await fixture.running.app.request(THREADS))
    const storedBodies = stored.flatMap((thread) => thread.messages.map((message) => message.body))
    expect(CLASHING_COMMENTS.filter((body) => storedBodies.includes(body))).toStrictEqual(
      answers.filter(({ response }) => response.status === 200).map(({ body }) => body),
    )
  })
})
