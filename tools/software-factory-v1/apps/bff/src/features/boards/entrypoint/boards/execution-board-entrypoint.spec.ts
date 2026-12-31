import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createBoardEntrypointInput, failingListEpics } from './__fixtures__/board-entrypoint-input'
import { createExecutionBoardEntrypoint } from './entrypoint'

const executionBoardResponseSchema = z.object({
  columns: z.array(z.object({ runs: z.array(z.object({ issueNumber: z.number() })) })),
})

describe('createExecutionBoardEntrypoint', () => {
  it.each([
    { epicSlug: 'riviere-extraction-workflows-v1', issueNumbers: [405] },
    { epicSlug: 'another-epic', issueNumbers: [] },
  ])(
    'serves the runs $issueNumbers for the epic filter $epicSlug',
    async ({ epicSlug, issueNumbers }) => {
      const app = new Hono().get(
        '/board',
        createExecutionBoardEntrypoint(createBoardEntrypointInput()),
      )

      const response = await app.request(`/board?epic=${epicSlug}`)

      const { columns } = executionBoardResponseSchema.parse(await response.json())
      expect(columns.flatMap((column) => column.runs).map((run) => run.issueNumber)).toStrictEqual(
        issueNumbers,
      )
    },
  )

  it('answers with 500 when the epics cannot be read', async () => {
    const input = createBoardEntrypointInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/board', createExecutionBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(500)
  })
})
