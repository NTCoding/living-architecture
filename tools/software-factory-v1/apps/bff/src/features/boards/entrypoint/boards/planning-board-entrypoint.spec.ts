import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createBoardEntrypointInput,
  EPIC,
  failingListEpics,
  listEpicsOf,
} from './__fixtures__/board-entrypoint-input'
import { createPlanningBoardEntrypoint } from './entrypoint'

const planningBoardResponseSchema = z.object({
  grouping: z.string(),
  columns: z.array(z.object({ cards: z.array(z.object({ slug: z.string() })) })),
})

describe('createPlanningBoardEntrypoint', () => {
  it('serves the epics in the requested grouping', async () => {
    const input = createBoardEntrypointInput({
      listEpics: listEpicsOf([{ ...EPIC, stage: 'task-creation' }]),
    })
    const app = new Hono().get('/board', createPlanningBoardEntrypoint(input))

    const response = await app.request('/board?grouping=stage-by-stage')

    const board = planningBoardResponseSchema.parse(await response.json())
    expect(board.grouping).toBe('stage-by-stage')
    expect(board.columns.at(-1)?.cards).toStrictEqual([{ slug: 'riviere-extraction-workflows-v1' }])
  })

  it('answers with 500 when the epics cannot be read', async () => {
    const input = createBoardEntrypointInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/board', createPlanningBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(500)
  })
})
