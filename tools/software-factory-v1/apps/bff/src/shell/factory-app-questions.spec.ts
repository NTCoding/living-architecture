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

const roundSchema = z.object({
  stage: z.string(),
  updatedAt: z.string(),
  questions: z.array(
    z.object({
      id: z.string(),
      answer: z.string().optional(),
      answeredAt: z.string().optional(),
    }),
  ),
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

describe('GET /api/epics/:slug', () => {
  it('returns the questions of the epic', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}`)

    const workspace = await parseJsonBody(workspaceSchema, response)
    expect(workspace.questions[0]?.stage).toBe('problem-definition')
    expect(workspace.questions[0]?.questions).toHaveLength(2)
  })
})

describe('POST /api/epics/:slug/questions/answers', () => {
  it('stores the answers to every question of the round at the same moment', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({
        stage: 'problem-definition',
        answers: [
          { questionId: 'q-who', answer: 'The maintainer who owns both repositories.' },
          { questionId: 'q-why', answer: 'It slows the review.' },
        ],
      }),
    })

    const round = await parseJsonBody(roundSchema, response)
    expect(round.questions.map((question) => question.answer)).toStrictEqual([
      'The maintainer who owns both repositories.',
      'It slows the review.',
    ])
    expect(new Set(round.questions.map((question) => question.answeredAt)).size).toBe(1)
  })

  it('returns 404 for an unknown question', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({
        stage: 'problem-definition',
        answers: [{ questionId: 'q-nope', answer: 'Anything.' }],
      }),
    })

    expect(response.status).toBe(404)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('not-found')
  })

  it('returns 404 for a stage that asks no questions', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({
        stage: 'prd',
        answers: [{ questionId: 'q-who', answer: 'Anything.' }],
      }),
    })

    expect(response.status).toBe(404)
    expect((await parseJsonBody(errorSchema, response)).error.code).toBe('not-found')
  })

  it('returns 400 for an answer without words', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({
        stage: 'problem-definition',
        answers: [{ questionId: 'q-why', answer: '   ' }],
      }),
    })

    expect(response.status).toBe(400)
  })

  it('returns 400 for a round without answers', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({ stage: 'problem-definition', answers: [] }),
    })

    expect(response.status).toBe(400)
  })

  it('returns 400 for a stage that is not a planning stage', async () => {
    const { running } = await fixture()

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({
        stage: 'not-a-stage',
        answers: [{ questionId: 'q-why', answer: 'Anything.' }],
      }),
    })

    expect(response.status).toBe(400)
  })

  it('returns 409 when the server is read only', async () => {
    const { running } = await fixture(true)

    const response = await running.app.request(`/api/epics/${EPIC}/questions/answers`, {
      method: 'POST',
      body: JSON.stringify({
        stage: 'problem-definition',
        answers: [{ questionId: 'q-why', answer: 'Anything.' }],
      }),
    })

    expect(response.status).toBe(409)
  })
})
