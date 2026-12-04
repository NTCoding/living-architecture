import { describe, expect, it } from 'vitest'
import {
  GetAllEpicsBoard,
  GetExecutionBoard,
  GetPlanningBoard,
  GetShippedArchive,
  SnapshotBoardSourceAdapter,
} from '../../../index'

function createTestAdapter(): SnapshotBoardSourceAdapter {
  return new SnapshotBoardSourceAdapter({
    listEpicSummaries: async () => [
      {
        slug: 'software-factory-ux',
        code: 'EP-15',
        title: 'Software Factory UX',
        summary: 'Workspace.',
        stage: 'prd',
        archiveState: 'active',
        openThreadCount: 2,
        unreadAgentEditCount: 1,
        activeDocType: 'prd',
        githubIssueNumbers: [],
        updatedAt: '2026-11-28T10:00:00.000Z',
      },
      {
        slug: 'phase-12',
        code: 'EP-11',
        title: 'Phase 12',
        summary: 'Done.',
        stage: 'planning-complete',
        archiveState: 'shipped',
        openThreadCount: 0,
        unreadAgentEditCount: 0,
        activeDocType: 'delivery',
        githubIssueNumbers: [380],
        updatedAt: '2026-11-15T10:00:00.000Z',
      },
    ],
    listExecutionRuns: async () => [
      {
        runId: 'run-409',
        issueNumber: 409,
        epicSlug: 'riviere-extraction-workflows-v1',
        title: 'Load workflow',
        status: 'running',
        boardColumn: 'ai-review',
        totalDurationSeconds: 2622,
        hasAnomaly: true,
        steps: [],
        verdicts: [],
        updatedAt: '2026-11-28T11:30:00.000Z',
      },
    ],
    listTicketsByNumbers: async () => [],
    listChangeRequestsForTickets: async () => [],
  })
}

describe('kanban-boards use cases', () => {
  it('queries all epics and planning boards via SnapshotBoardSourceAdapter', async () => {
    const adapter = createTestAdapter()

    const allEpics = await new GetAllEpicsBoard(adapter).execute({})
    const filteredEpics = await new GetAllEpicsBoard(adapter).execute({ epicSlugs: ['unknown'] })
    const planning = await new GetPlanningBoard(adapter).execute({ grouping: '5-grouped' })

    expect(allEpics.board.planning).toHaveLength(1)
    expect(filteredEpics.board.planning).toHaveLength(0)
    expect(planning.board.columns).toHaveLength(5)
  })

  it('queries execution and shipped boards via SnapshotBoardSourceAdapter', async () => {
    const adapter = createTestAdapter()

    const executionAll = await new GetExecutionBoard(adapter).execute({})
    const executionFiltered = await new GetExecutionBoard(adapter).execute({ epicSlug: 'other' })
    const shippedAll = await new GetShippedArchive(adapter).execute({})
    const shippedLimited = await new GetShippedArchive(adapter).execute({ limit: 0 })

    expect(executionAll.board.columns[2]?.runs).toHaveLength(1)
    expect(executionFiltered.board.columns[2]?.runs).toHaveLength(0)
    expect(shippedAll.archive.epics).toHaveLength(1)
    expect(shippedLimited.archive.epics).toHaveLength(0)
  })

  it('leaves the tracker alone for a board with no epic issue numbers', async () => {
    const askedForTickets: (readonly number[])[] = []
    const askedForChangeRequests: (readonly number[])[] = []
    const adapter = new SnapshotBoardSourceAdapter({
      listEpicSummaries: async () => [],
      listExecutionRuns: async () => [],
      listTicketsByNumbers: async (numbers) => {
        askedForTickets.push(numbers)
        return []
      },
      listChangeRequestsForTickets: async (numbers) => {
        askedForChangeRequests.push(numbers)
        return []
      },
    })

    const board = await new GetAllEpicsBoard(adapter).execute({})
    const execution = await new GetExecutionBoard(adapter).execute({})
    const archive = await new GetShippedArchive(adapter).execute({})

    expect(board.board.planning).toStrictEqual([])
    expect(execution.board.columns.flatMap((column) => column.runs)).toStrictEqual([])
    expect(archive.archive.epics).toStrictEqual([])
    expect([askedForTickets, askedForChangeRequests]).toStrictEqual([[], []])
  })

  it('asks the issue tracker about the ticket of every run and leaves out a finished one', async () => {
    const askedForNumbers: (readonly number[])[] = []
    const adapter = new SnapshotBoardSourceAdapter({
      listEpicSummaries: async () => [],
      listExecutionRuns: async () => [
        {
          runId: 'run-409',
          issueNumber: 409,
          epicSlug: 'ep',
          title: 'Finished',
          status: 'completed',
          boardColumn: 'human-review',
          totalDurationSeconds: 10,
          hasAnomaly: false,
          steps: [],
          verdicts: [],
          updatedAt: '2026-11-28T11:30:00.000Z',
        },
        {
          runId: 'run-412',
          issueNumber: 412,
          epicSlug: 'ep',
          title: 'Queued',
          status: 'queued',
          boardColumn: 'queued',
          totalDurationSeconds: 10,
          hasAnomaly: false,
          steps: [],
          verdicts: [],
          updatedAt: '2026-11-28T11:30:00.000Z',
        },
      ],
      listTicketsByNumbers: async (numbers) => {
        askedForNumbers.push(numbers)
        return [
          {
            number: 409,
            title: 'Finished',
            state: 'closed',
            url: 'https://example.test/issues/409',
            labels: [],
            updatedAt: '2026-11-28T11:30:00.000Z',
          },
        ]
      },
      listChangeRequestsForTickets: async () => [],
    })

    const board = await new GetExecutionBoard(adapter).execute({})

    expect(askedForNumbers).toStrictEqual([[409, 412]])
    expect(
      board.board.columns.flatMap((column) => column.runs).map((run) => run.runId),
    ).toStrictEqual(['run-412'])
  })
})
