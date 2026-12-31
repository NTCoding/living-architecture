import {
  InMemoryTelemetryStorageClient,
  RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { IssueTrackerReader } from '@software-factory/issue-tracking-use-cases'
import {
  IssueTrackerUnavailableError,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import {
  EpicListLoader,
  InMemoryPlanningStorageClient,
  ListEpics,
} from '@software-factory/planning-use-cases'
import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  createAllEpicsBoardEntrypoint,
  createExecutionBoardEntrypoint,
  createPlanningBoardEntrypoint,
  createShippedArchiveEntrypoint,
  parsePlanningBoardGrouping,
  type BoardsEntrypointInput,
} from './entrypoint'

const EPIC: EpicSnapshot = {
  slug: 'riviere-extraction-workflows-v1',
  code: 'EP-13',
  title: 'Riviere Extraction Workflows V1',
  summary: 'Rebuild an extracted graph inside a codebase.',
  stage: 'planning-complete',
  archiveState: 'active',
  githubIssueNumbers: [405, 422],
  updatedAt: '2026-11-30T09:51:14.287Z',
}

const TICKET: TrackedTicket = {
  number: 405,
  title: 'Introduce ExtractionStage and graph extraction services',
  state: 'open',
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

const MISSING_ISSUE_LINE =
  "marker.yml githubIssueNumbers for epic 'riviere-extraction-workflows-v1' names GitHub issue 422, which this repository does not have."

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

const allEpicsBoardResponseSchema = z.object({
  inProgress: z.array(z.object({ slug: z.string(), activeRunCount: z.number() })),
})

const planningBoardResponseSchema = z.object({
  grouping: z.string(),
  columns: z.array(z.object({ cards: z.array(z.object({ slug: z.string() })) })),
})

const executionBoardResponseSchema = z.object({
  columns: z.array(z.object({ runs: z.array(z.object({ issueNumber: z.number() })) })),
})

const shippedArchiveResponseSchema = z.object({
  epics: z.array(z.object({ slug: z.string() })),
})

const issueTracker: IssueTrackerReader = {
  loadTicketsByMilestone: async () => ({ tickets: [TICKET] }),
  loadTicketsByNumbers: async (numbers) => {
    if (numbers.includes(422)) {
      throw new MissingIssueError(422)
    }
    return { tickets: [TICKET].filter((ticket) => numbers.includes(ticket.number)) }
  },
  loadOpenChangeRequests: async () => ({ changeRequests: [] }),
  loadChangeRequestsForTickets: async () => ({ changeRequests: [] }),
}

function listEpicsOf(epics: readonly EpicSnapshot[]): ListEpics {
  return new ListEpics(
    new EpicListLoader(
      new InMemoryPlanningStorageClient({
        epics,
        documents: [],
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: {},
      }),
    ),
  )
}

function failingListEpics(): ListEpics {
  const storage = new InMemoryPlanningStorageClient()
  vi.spyOn(storage, 'listEpicRecords').mockRejectedValue(
    new UnexpectedBoardFailureError('storage failed'),
  )
  return new ListEpics(new EpicListLoader(storage))
}

function createInput(overrides: Partial<BoardsEntrypointInput> = {}): BoardsEntrypointInput {
  return {
    listEpics: listEpicsOf([EPIC]),
    telemetry: new RecordedRunLoader(
      new InMemoryTelemetryStorageClient({
        runs: [RUN],
        spansByRun: {},
        toolCallsByRun: {},
        transcriptsByRun: {},
      }),
    ),
    issueTracker,
    reportUnresolvedIssueNumbers: () => undefined,
    ...overrides,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('parsePlanningBoardGrouping', () => {
  it('returns the stage-by-stage grouping when it is requested', () => {
    expect(parsePlanningBoardGrouping('stage-by-stage')).toBe('stage-by-stage')
  })

  it.each([undefined, 'unknown'])('returns the 5-grouped grouping for %s', (raw) => {
    expect(parsePlanningBoardGrouping(raw)).toBe('5-grouped')
  })
})

describe('createAllEpicsBoardEntrypoint', () => {
  it('responds with the epic of a running run in progress', async () => {
    const app = new Hono().get('/board', createAllEpicsBoardEntrypoint(createInput()))

    const response = await app.request('/board')

    expect(allEpicsBoardResponseSchema.parse(await response.json()).inProgress).toStrictEqual([
      { slug: 'riviere-extraction-workflows-v1', activeRunCount: 1 },
    ])
  })

  it('reports the marker file that contains an issue number without an issue', async () => {
    const reported: string[] = []
    const input = createInput({
      reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
    })

    await new Hono().get('/board', createAllEpicsBoardEntrypoint(input)).request('/board')

    expect(reported).toStrictEqual([MISSING_ISSUE_LINE])
  })

  it('writes a missing issue to stderr when no reporter is given', async () => {
    const writeError = vi.spyOn(console, 'error').mockReturnValue(undefined)
    const input = createInput({ reportUnresolvedIssueNumbers: undefined })

    await new Hono().get('/board', createAllEpicsBoardEntrypoint(input)).request('/board')

    expect(writeError.mock.calls).toStrictEqual([[MISSING_ISSUE_LINE]])
  })

  it('responds with status 503 when the issue tracker is unavailable', async () => {
    const input = createInput({
      issueTracker: {
        ...issueTracker,
        loadChangeRequestsForTickets: async () => {
          throw new IssueTrackerUnavailableError('GitHub rate limit exceeded')
        },
      },
    })
    const app = new Hono().get('/board', createAllEpicsBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(503)
  })
})

describe('createPlanningBoardEntrypoint', () => {
  it('responds with the epics in the requested grouping', async () => {
    const app = new Hono().get('/board', createPlanningBoardEntrypoint(createInput()))

    const response = await app.request('/board?grouping=stage-by-stage')
    const board = planningBoardResponseSchema.parse(await response.json())

    expect(board.grouping).toBe('stage-by-stage')
    expect(board.columns.at(-1)?.cards).toStrictEqual([{ slug: 'riviere-extraction-workflows-v1' }])
  })

  it('responds with status 500 when the epics cannot be read', async () => {
    const input = createInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/board', createPlanningBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(500)
  })
})

describe('createExecutionBoardEntrypoint', () => {
  it.each([
    { epicSlug: 'riviere-extraction-workflows-v1', issueNumbers: [405] },
    { epicSlug: 'another-epic', issueNumbers: [] },
  ])('responds with the runs $issueNumbers of $epicSlug', async ({ epicSlug, issueNumbers }) => {
    const app = new Hono().get('/board', createExecutionBoardEntrypoint(createInput()))

    const response = await app.request(`/board?epic=${epicSlug}`)
    const { columns } = executionBoardResponseSchema.parse(await response.json())

    expect(columns.flatMap((column) => column.runs).map((run) => run.issueNumber)).toStrictEqual(
      issueNumbers,
    )
  })

  it('responds with status 500 when the epics cannot be read', async () => {
    const input = createInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/board', createExecutionBoardEntrypoint(input))

    expect((await app.request('/board')).status).toBe(500)
  })
})

describe('createShippedArchiveEntrypoint', () => {
  it('responds with the shipped epics', async () => {
    const input = createInput({ listEpics: listEpicsOf([{ ...EPIC, archiveState: 'shipped' }]) })
    const app = new Hono().get('/archive', createShippedArchiveEntrypoint(input))

    const response = await app.request('/archive')

    expect(shippedArchiveResponseSchema.parse(await response.json()).epics).toStrictEqual([
      { slug: 'riviere-extraction-workflows-v1' },
    ])
  })

  it('writes a missing issue to stderr when no reporter is given', async () => {
    const writeError = vi.spyOn(console, 'error').mockReturnValue(undefined)
    const input = createInput({
      listEpics: listEpicsOf([{ ...EPIC, archiveState: 'shipped' }]),
      reportUnresolvedIssueNumbers: undefined,
    })

    await new Hono().get('/archive', createShippedArchiveEntrypoint(input)).request('/archive')

    expect(writeError.mock.calls).toStrictEqual([[MISSING_ISSUE_LINE]])
  })

  it('responds with status 500 when the epics cannot be read', async () => {
    const input = createInput({ listEpics: failingListEpics() })
    const app = new Hono().get('/archive', createShippedArchiveEntrypoint(input))

    expect((await app.request('/archive')).status).toBe(500)
  })
})
