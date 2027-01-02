import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createExecutionBoardEntrypointInput,
  failingListEpics,
} from './__fixtures__/board-entrypoint-input'
import { createExecutionBoardEntrypoint } from './entrypoint'

const executionBoardResponseSchema = z.object({
  ticketsToBuild: z.array(
    z.object({
      issueNumber: z.number(),
      epicCode: z.string(),
      blockedBy: z.array(z.object({ issueNumber: z.number(), title: z.string() })),
    }),
  ),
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
        createExecutionBoardEntrypoint(createExecutionBoardEntrypointInput()),
      )

      const response = await app.request(`/board?epic=${epicSlug}`)

      const { columns } = executionBoardResponseSchema.parse(await response.json())
      expect(columns.flatMap((column) => column.runs).map((run) => run.issueNumber)).toStrictEqual(
        issueNumbers,
      )
    },
  )

  it('serves the tickets without a run with the tickets that block them', async () => {
    const app = new Hono().get(
      '/board',
      createExecutionBoardEntrypoint(createExecutionBoardEntrypointInput()),
    )

    const response = await app.request('/board')

    const { ticketsToBuild } = executionBoardResponseSchema.parse(await response.json())
    expect(ticketsToBuild).toStrictEqual([
      {
        issueNumber: 406,
        epicCode: 'EP-13',
        blockedBy: [
          { issueNumber: 405, title: 'Introduce ExtractionStage and graph extraction services' },
        ],
      },
    ])
  })

  it('answers with 500 when the epics cannot be read', async () => {
    const input = createExecutionBoardEntrypointInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/board', createExecutionBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(500)
  })
})
