import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequestsSnapshot,
  IssueTrackerReader,
  TrackedTicketsSnapshot,
} from '@software-factory/issue-tracking-use-cases'
import {
  IssueTrackerUnavailableError,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicListQueryModel } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createAllEpicsBoardEntrypoint,
  createExecutionBoardEntrypoint,
  createPlanningBoardEntrypoint,
  createShippedArchiveEntrypoint,
} from './entrypoint'

const EPIC: EpicSummary = {
  slug: 'riviere-extraction-workflows-v1',
  code: 'EP-13',
  title: 'Riviere Extraction Workflows V1',
  summary: 'Rebuild an extracted graph inside a codebase.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [405, 422],
  updatedAt: '2026-11-30T09:51:14.287Z',
}

const TICKET: TrackedTicket = {
  number: 405,
  title: 'Introduce ExtractionStage and graph extraction services',
  state: 'closed',
  url: 'https://github.com/NTCoding/living-architecture/issues/405',
  labels: ['software-factory'],
  updatedAt: '2026-11-30T09:00:00.000Z',
}

const RUN: ExecutionRunSummary = {
  runId: 'issue-405-1',
  issueNumber: 405,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-30T09:30:00.000Z',
}

class MissingIssueError extends Error {
  constructor(issueNumber: number) {
    super(`'gh issue view ${String(issueNumber)}' exited with 1: Could not resolve to an issue.`)
    this.name = 'MissingIssueError'
  }
}

class UnexpectedBoardFailureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnexpectedBoardFailureError'
  }
}

const executionBoardResponseSchema = z.object({
  columns: z.array(z.object({ runs: z.array(z.object({ issueNumber: z.number() })) })),
})

const shippedArchiveResponseSchema = z.object({
  epics: z.array(z.object({ slug: z.string() })),
})

function createIssueTracker(
  tickets: readonly TrackedTicket[],
  missingNumbers: readonly number[],
): IssueTrackerReader {
  return {
    loadTicketsByMilestone: async () => ({ tickets }),
    loadTicketsByNumbers: async (numbers): Promise<TrackedTicketsSnapshot> => {
      const missingNumber = numbers.find((number) => missingNumbers.includes(number))
      if (missingNumber !== undefined) {
        throw new MissingIssueError(missingNumber)
      }
      return { tickets: tickets.filter((ticket) => numbers.includes(ticket.number)) }
    },
    loadOpenChangeRequests: async (): Promise<ChangeRequestsSnapshot> => ({ changeRequests: [] }),
    loadChangeRequestsForTickets: async (): Promise<ChangeRequestsSnapshot> => ({
      changeRequests: [],
    }),
  }
}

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
  it('names the artefact claiming a missing issue while keeping resolved tickets', async () => {
    const reported: string[] = []
    const app = buildApp([EPIC], [422], (lines) => reported.push(...lines))

    const response = await app.request('/api/boards/all-epics')

    expect(response.status).toBe(200)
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

  it('maps IssueTrackerUnavailableError to HTTP 503', async () => {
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

describe('createExecutionBoardEntrypoint', () => {
  it('serves the execution board filtered by epic slug with attributed runs', async () => {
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

  it('maps unexpected errors from execution board loading to HTTP 500', async () => {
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

describe('createPlanningBoardEntrypoint', () => {
  it('maps unexpected errors from planning board loading to HTTP 500', async () => {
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

describe('createShippedArchiveEntrypoint', () => {
  it('serves the shipped archive while logging unresolved issues to stderr by default', async () => {
    const written: string[] = []
    const originalError = console.error
    console.error = (line: string) => {
      written.push(line)
    }
    const app = new Hono()
    app.get(
      '/api/boards/shipped',
      createShippedArchiveEntrypoint({
        listEpics: {
          execute: async (): Promise<EpicListQueryModel> => ({
            epics: [{ ...EPIC, archiveState: 'shipped' }],
          }),
        },
        telemetry: { loadRunSummaries: async () => ({ runs: [] }) },
        issueTracker: createIssueTracker([TICKET], [422]),
      }),
    )

    try {
      const response = await app.request('/api/boards/shipped')
      expect(response.status).toBe(200)
      const body = shippedArchiveResponseSchema.parse(await response.json())
      expect(body.epics.map((epic) => epic.slug)).toStrictEqual(['riviere-extraction-workflows-v1'])
    } finally {
      console.error = originalError
    }

    expect(written).toHaveLength(1)
  })

  it('maps unexpected errors from shipped archive loading to HTTP 500', async () => {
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
