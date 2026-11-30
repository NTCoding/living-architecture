import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createFactoryFixture,
  parseJsonBody,
  removeFactoryFixture,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const fixtures: FactoryFixture[] = []

const EPIC = 'eclair-filters'

const questionSchema = z.object({
  id: z.string(),
  answer: z.string().optional(),
  answeredAt: z.string().optional(),
})

const workspaceSchema = z.object({
  questions: z.array(
    z.object({ stage: z.string(), questions: z.array(z.object({ id: z.string() })) }),
  ),
})

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })

async function fixture(readOnly = false): Promise<FactoryFixture> {
  const created = await createFactoryFixture(readOnly)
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

describe('factory question routes', () => {
  it('serves the questions of an epic workspace', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}`)

    const workspace = await parseJsonBody(workspaceSchema, response)
    expect(workspace.questions[0]?.stage).toBe('problem-definition')
    expect(workspace.questions[0]?.questions).toHaveLength(2)
  })

  it('answers a question and clears the answer again', async () => {
    const { running } = await fixture()

    const answered = await running.app.request(`/api/epics/${EPIC}/questions/q-why/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer: 'It slows the review.' }),
    })
    const cleared = await running.app.request(`/api/epics/${EPIC}/questions/q-why/clear`, {
      method: 'POST',
    })

    const answer = await parseJsonBody(questionSchema, answered)
    expect(answer.answer).toBe('It slows the review.')
    expect(answer.answeredAt).toBeDefined()
    expect((await parseJsonBody(questionSchema, cleared)).answer).toBeUndefined()
  })

  it('answers an unknown question with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/q-nope/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer: 'Anything.' }),
    })

    expect(response.status).toBe(404)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('not-found')
  })

  it('answers an empty answer with 400', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/q-why/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer: '   ' }),
    })

    expect(response.status).toBe(400)
  })

  it('refuses an answer when the server is read only', async () => {
    const { running } = await fixture(true)

    const response = await running.app.request(`/api/epics/${EPIC}/questions/q-why/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer: 'Anything.' }),
    })

    expect(response.status).toBe(409)
  })

  it('refuses a clear when the server is read only', async () => {
    const { running } = await fixture(true)

    const response = await running.app.request(`/api/epics/${EPIC}/questions/q-why/clear`, {
      method: 'POST',
    })

    expect(response.status).toBe(409)
  })

  it('answers a question path without an id with 404', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/`, { method: 'POST' })

    expect(response.status).toBe(404)
  })
})
