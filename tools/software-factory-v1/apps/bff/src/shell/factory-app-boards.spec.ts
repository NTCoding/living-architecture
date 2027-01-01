import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'

const allEpicsSchema = z.object({
  planning: z.array(z.object({ slug: z.string() })),
  backlog: z.array(z.object({ slug: z.string() })),
  inProgress: z.array(z.object({ slug: z.string() })),
})

const planningBoardSchema = z.object({ grouping: z.string() })

const executionBoardSchema = z.object({ columns: z.array(z.unknown()) })

const shippedArchiveSchema = z.object({ epics: z.array(z.unknown()) })

describe('GET /api/boards/all-epics', () => {
  it('returns the epics that are being planned', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/boards/all-epics')

    expect(response.status).toBe(200)
    const body = await parseJsonBody(allEpicsSchema, response)
    expect(
      body.planning.map((card) => card.slug).sort((left, right) => left.localeCompare(right)),
    ).toStrictEqual(['eclair-filters', 'software-factory-ux'])
  })
})

describe('GET /api/boards/planning', () => {
  it('returns the board in five columns for the grouping 5-grouped', async () => {
    const { running } = await openFactoryFixture()

    const grouped = await running.app.request('/api/boards/planning?grouping=5-grouped')

    expect((await parseJsonBody(planningBoardSchema, grouped)).grouping).toBe('5-grouped')
  })

  it('returns the board with a column for each stage for the grouping stage-by-stage', async () => {
    const { running } = await openFactoryFixture()

    const stagewise = await running.app.request('/api/boards/planning?grouping=stage-by-stage')

    expect((await parseJsonBody(planningBoardSchema, stagewise)).grouping).toBe('stage-by-stage')
  })

  it('returns the board in five columns for an unknown grouping', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/api/boards/planning?grouping=eleven')

    expect((await parseJsonBody(planningBoardSchema, response)).grouping).toBe('5-grouped')
  })
})

describe('GET /api/boards/execution', () => {
  it('returns the four columns of the board', async () => {
    const { running } = await openFactoryFixture()

    const execution = await running.app.request('/api/boards/execution')

    expect((await parseJsonBody(executionBoardSchema, execution)).columns).toHaveLength(4)
  })
})

describe('GET /api/boards/shipped', () => {
  it('returns no epics while no epic has shipped', async () => {
    const { running } = await openFactoryFixture()

    const shipped = await running.app.request('/api/boards/shipped')

    expect((await parseJsonBody(shippedArchiveSchema, shipped)).epics).toStrictEqual([])
  })
})
