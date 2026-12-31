import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import type { EpicListQueryModel } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { EPIC, RUN, TICKET, createIssueTracker } from './__fixtures__/board-entrypoint-input'
import { createAllEpicsBoardEntrypoint } from './entrypoint'

function buildApp(
  epics: readonly EpicSummary[],
  missingNumbers: readonly number[],
  reportUnresolvedIssueNumbers?: (lines: readonly string[]) => void,
): Hono {
  const app = new Hono()
  app.get(
    '/api/boards/all-epics',
    createAllEpicsBoardEntrypoint({
      listEpics: { execute: async (): Promise<EpicListQueryModel> => ({ epics }) },
      telemetry: { loadRunSummaries: async () => ({ runs: [RUN] }) },
      issueTracker: createIssueTracker([TICKET], missingNumbers),
      reportUnresolvedIssueNumbers,
    }),
  )
  return app
}

describe('createAllEpicsBoardEntrypoint', () => {
  it('serves the board when an epic names a GitHub issue that does not exist', async () => {
    const app = buildApp([EPIC], [422], () => undefined)

    const response = await app.request('/api/boards/all-epics')

    expect(response.status).toBe(200)
  })

  it('reports the epic that names a GitHub issue that does not exist', async () => {
    const reported: string[] = []
    const app = buildApp([EPIC], [422], (lines) => reported.push(...lines))

    await app.request('/api/boards/all-epics')

    expect(reported).toStrictEqual([
      "marker.yml githubIssueNumbers for epic 'riviere-extraction-workflows-v1' names GitHub issue 422, which this repository does not have.",
    ])
  })

  it('writes an unresolved issue to stderr when no reporter is injected', async () => {
    const written: string[] = []
    const originalError = console.error
    console.error = (line: string) => {
      written.push(line)
    }
    const app = buildApp(
      [
        {
          ...EPIC,
          slug: 'orphan-epic',
          githubIssueNumbers: [422],
        },
      ],
      [422],
    )
    try {
      await app.request('/api/boards/all-epics')
    } finally {
      console.error = originalError
    }

    expect(written).toStrictEqual([
      "marker.yml githubIssueNumbers for epic 'orphan-epic' names GitHub issue 422, which this repository does not have.",
    ])
  })

  it('answers with 503 when the issue tracker is unavailable', async () => {
    const app = new Hono()
    app.get(
      '/api/boards/all-epics',
      createAllEpicsBoardEntrypoint({
        listEpics: {
          execute: async () => {
            throw new IssueTrackerUnavailableError('GitHub rate limit exceeded')
          },
        },
        telemetry: { loadRunSummaries: async () => ({ runs: [] }) },
        issueTracker: createIssueTracker([TICKET], []),
      }),
    )

    expect((await app.request('/api/boards/all-epics')).status).toBe(503)
  })
})
