import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  MISSING_ISSUE_LINE,
  createBoardEntrypointInput,
  failingListEpics,
  issueTracker,
} from './__fixtures__/board-entrypoint-input'
import { createAllEpicsBoardEntrypoint } from './entrypoint'

const allEpicsBoardResponseSchema = z.object({
  inProgress: z.array(z.object({ slug: z.string(), activeRunCount: z.number() })),
})

const unavailableBoardResponseSchema = z.object({
  inProgress: z.array(z.object({ slug: z.string() })),
  issueTrackerUnavailableReason: z.string(),
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createAllEpicsBoardEntrypoint', () => {
  it('serves the epic of a running run in progress', async () => {
    const app = new Hono().get(
      '/board',
      createAllEpicsBoardEntrypoint(createBoardEntrypointInput()),
    )

    const response = await app.request('/board')

    expect(allEpicsBoardResponseSchema.parse(await response.json()).inProgress).toStrictEqual([
      { slug: 'riviere-extraction-workflows-v1', activeRunCount: 1 },
    ])
  })

  it('answers with 200 when an epic names a GitHub issue that does not exist', async () => {
    const app = new Hono().get(
      '/board',
      createAllEpicsBoardEntrypoint(createBoardEntrypointInput()),
    )

    expect((await app.request('/board')).status).toBe(200)
  })

  it('reports the marker file that names a GitHub issue that does not exist', async () => {
    const reported: string[] = []
    const input = createBoardEntrypointInput({
      reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
    })

    await new Hono().get('/board', createAllEpicsBoardEntrypoint(input)).request('/board')

    expect(reported).toStrictEqual([MISSING_ISSUE_LINE])
  })

  it('serves the epics with the reason when the issue tracker is unavailable', async () => {
    vi.spyOn(issueTracker, 'loadChangeRequestsForTickets').mockRejectedValueOnce(
      new IssueTrackerUnavailableError('GitHub rate limit exceeded'),
    )
    const input = createBoardEntrypointInput({ issueTracker })
    const app = new Hono().get('/board', createAllEpicsBoardEntrypoint(input))

    const response = await app.request('/board')

    expect(unavailableBoardResponseSchema.parse(await response.json())).toStrictEqual({
      inProgress: [{ slug: 'riviere-extraction-workflows-v1' }],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: GitHub rate limit exceeded',
    })
  })

  it('answers with 500 when the epics cannot be read', async () => {
    const input = createBoardEntrypointInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/board', createAllEpicsBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(500)
  })
})
