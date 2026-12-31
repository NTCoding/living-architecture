import { describe, expect, it } from 'vitest'
import { openFactoryFixture, type FactoryFixture } from './__fixtures__/factory-fixture'

const EPIC = 'software-factory-ux'

const OPENING_ROUND = [1, 2, 3, 4].map((position) => ({
  id: `q-${String(position)}`,
  round: 1,
  question: `What is the biggest delivery risk, part ${String(position)}?`,
  why: 'Captures mitigation criteria in the PRD.',
}))

async function publishQuestions(
  { running }: FactoryFixture,
  stage: string,
  questions: readonly unknown[],
): Promise<Response> {
  return running.app.request(`/api/epics/${EPIC}/questions/${stage}`, {
    method: 'PUT',
    body: JSON.stringify({ questions }),
  })
}

describe('createFactoryApp question publishing route', () => {
  it('answers published questions with the epic and the stage they belong to', async () => {
    const fixture = await openFactoryFixture()

    const response = await publishQuestions(fixture, 'prd', OPENING_ROUND)

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ epicSlug: EPIC, stage: 'prd' })
  })

  it('queues no agent work when the agent publishes questions', async () => {
    const fixture = await openFactoryFixture()

    await publishQuestions(fixture, 'prd', OPENING_ROUND)

    const wait = await fixture.running.app.request(`/api/agent/wait?epic=${EPIC}&timeoutMs=30`)
    expect(await wait.json()).toStrictEqual({ status: 'timeout', items: [] })
  })

  it('answers an opening round of three questions with 400 invalid-round', async () => {
    const fixture = await openFactoryFixture()

    const response = await publishQuestions(fixture, 'prd', OPENING_ROUND.slice(0, 3))

    expect(response.status).toBe(400)
    expect(await response.json()).toStrictEqual({
      error: {
        code: 'invalid-round',
        message: "A stage opens on 4 questions, and round 1 of 'prd' holds 3.",
      },
    })
  })

  it('answers questions for an unknown stage with 400', async () => {
    const fixture = await openFactoryFixture()

    const response = await publishQuestions(fixture, 'not-a-stage', [
      { id: 'q', round: 1, question: '?' },
    ])

    expect(response.status).toBe(400)
  })

  it('answers a question without words with 400', async () => {
    const fixture = await openFactoryFixture()

    const response = await publishQuestions(fixture, 'prd', [{ id: '', round: 0, question: '' }])

    expect(response.status).toBe(400)
  })
})
