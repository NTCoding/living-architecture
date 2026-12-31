import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  EPIC,
  MISSING_ISSUE_LINE,
  createBoardEntrypointInput,
  failingListEpics,
  listEpicsOf,
} from './__fixtures__/board-entrypoint-input'
import { createShippedArchiveEntrypoint } from './entrypoint'

const shippedArchiveResponseSchema = z.object({
  epics: z.array(z.object({ slug: z.string() })),
})

describe('createShippedArchiveEntrypoint', () => {
  it('serves the epics that have shipped', async () => {
    const input = createBoardEntrypointInput({
      listEpics: listEpicsOf([{ ...EPIC, archiveState: 'shipped' }]),
    })
    const app = new Hono().get('/archive', createShippedArchiveEntrypoint(input))

    const response = await app.request('/archive')

    expect(shippedArchiveResponseSchema.parse(await response.json()).epics).toStrictEqual([
      { slug: 'riviere-extraction-workflows-v1' },
    ])
  })

  it('reports the marker file that names a GitHub issue that does not exist', async () => {
    const reported: string[] = []
    const input = createBoardEntrypointInput({
      listEpics: listEpicsOf([{ ...EPIC, archiveState: 'shipped' }]),
      reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
    })

    await new Hono().get('/archive', createShippedArchiveEntrypoint(input)).request('/archive')

    expect(reported).toStrictEqual([MISSING_ISSUE_LINE])
  })

  it('answers with 500 when the epics cannot be read', async () => {
    const input = createBoardEntrypointInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/archive', createShippedArchiveEntrypoint(input))

    expect((await app.request('/archive')).status).toBe(500)
  })
})
