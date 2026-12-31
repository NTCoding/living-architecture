import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import type { EpicListQueryModel } from '@software-factory/planning-use-cases'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  EPIC,
  RUN,
  TICKET,
  UnexpectedBoardFailureError,
  createIssueTracker,
} from './__fixtures__/board-entrypoint-input'
import { createExecutionBoardEntrypoint } from './entrypoint'

const executionBoardResponseSchema = z.object({
  columns: z.array(z.object({ runs: z.array(z.object({ issueNumber: z.number() })) })),
})

describe('createExecutionBoardEntrypoint', () => {
  it('serves the runs of the epic the board is filtered by', async () => {
    const app = new Hono()
    const openTicket: TrackedTicket = { ...TICKET, state: 'open' }
    const input = {
      listEpics: { execute: async (): Promise<EpicListQueryModel> => ({ epics: [EPIC] }) },
      telemetry: { loadRunSummaries: async () => ({ runs: [RUN] }) },
      issueTracker: createIssueTracker([openTicket], []),
      reportUnresolvedIssueNumbers: () => undefined,
    }
    app.get('/api/boards/execution', createExecutionBoardEntrypoint(input))

    const response = await app.request('/api/boards/execution?epic=riviere-extraction-workflows-v1')

    expect(response.status).toBe(200)
    const body = executionBoardResponseSchema.parse(await response.json())
    expect(body.columns.flatMap((column) => column.runs).map((run) => run.issueNumber)).toContain(
      405,
    )
  })

  it('answers with 500 when the epics cannot be read', async () => {
    const app = new Hono()
    app.get(
      '/api/boards/execution',
      createExecutionBoardEntrypoint({
        listEpics: {
          execute: async () => {
            throw new UnexpectedBoardFailureError('execution failed')
          },
        },
        telemetry: { loadRunSummaries: async () => ({ runs: [] }) },
        issueTracker: createIssueTracker([TICKET], []),
      }),
    )

    expect((await app.request('/api/boards/execution')).status).toBe(500)
  })
})
