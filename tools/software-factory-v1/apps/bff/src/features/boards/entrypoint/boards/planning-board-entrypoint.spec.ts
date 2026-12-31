import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import {
  TICKET,
  UnexpectedBoardFailureError,
  createIssueTracker,
} from './__fixtures__/board-entrypoint-input'
import { createPlanningBoardEntrypoint } from './entrypoint'

describe('createPlanningBoardEntrypoint', () => {
  it('answers with 500 when the epics cannot be read', async () => {
    const app = new Hono()
    app.get(
      '/api/boards/planning',
      createPlanningBoardEntrypoint({
        listEpics: {
          execute: async () => {
            throw new UnexpectedBoardFailureError('storage failed')
          },
        },
        telemetry: { loadRunSummaries: async () => ({ runs: [] }) },
        issueTracker: createIssueTracker([TICKET], []),
      }),
    )

    expect((await app.request('/api/boards/planning')).status).toBe(500)
  })
})
