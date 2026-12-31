import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  EPIC,
  TICKET,
  UnexpectedBoardFailureError,
  createIssueTracker,
} from './__fixtures__/board-entrypoint-input'
import { createShippedArchiveEntrypoint } from './entrypoint'

const shippedArchiveResponseSchema = z.object({
  epics: z.array(z.object({ slug: z.string() })),
})

function appWithAShippedEpic(): Hono {
  const app = new Hono()
  app.get(
    '/api/boards/shipped',
    createShippedArchiveEntrypoint({
      listEpics: {
        execute: async () => ({ epics: [{ ...EPIC, archiveState: 'shipped' }] }),
      },
      telemetry: { loadRunSummaries: async () => ({ runs: [] }) },
      issueTracker: createIssueTracker([TICKET], [422]),
    }),
  )
  return app
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createShippedArchiveEntrypoint', () => {
  it('serves the epics that have shipped', async () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined)

    const response = await appWithAShippedEpic().request('/api/boards/shipped')

    expect(response.status).toBe(200)
    const body = shippedArchiveResponseSchema.parse(await response.json())
    expect(body.epics.map((epic) => epic.slug)).toStrictEqual(['riviere-extraction-workflows-v1'])
  })

  it('writes an unresolved issue to stderr when no reporter is injected', async () => {
    const write = vi.spyOn(console, 'error').mockReturnValue(undefined)

    await appWithAShippedEpic().request('/api/boards/shipped')

    expect(write).toHaveBeenCalledTimes(1)
  })

  it('answers with 500 when the epics cannot be read', async () => {
    const app = new Hono()
    app.get(
      '/api/boards/shipped',
      createShippedArchiveEntrypoint({
        listEpics: {
          execute: async () => {
            throw new UnexpectedBoardFailureError('shipped failed')
          },
        },
        telemetry: { loadRunSummaries: async () => ({ runs: [] }) },
        issueTracker: createIssueTracker([TICKET], []),
      }),
    )

    expect((await app.request('/api/boards/shipped')).status).toBe(500)
  })
})
