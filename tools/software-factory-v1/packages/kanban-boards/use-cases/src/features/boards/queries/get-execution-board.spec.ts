import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import {
  IssueTrackerUnavailableError,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { describe, expect, it, vi } from 'vitest'
import { BoardSourceLoader } from '../data-access/boards/board-source-loader'
import { TicketsToBuildLoader } from '../data-access/boards/tickets-to-build-loader'
import { GetExecutionBoard } from './get-execution-board'

const RUN: ExecutionRunSummary = {
  runId: 'run-409',
  issueNumber: 409,
  epicSlug: 'riviere-extraction-workflows-v1',
  title: 'Load workflow',
  status: 'running',
  boardColumn: 'ai-review',
  totalDurationSeconds: 2622,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-28T11:30:00.000Z',
}

function openTicket(number: number): TrackedTicket {
  return {
    number,
    title: `Ticket ${String(number)}`,
    state: 'open',
    url: `https://example.test/issues/${String(number)}`,
    labels: ['bug'],
    assignees: [],
    updatedAt: '2026-11-28T11:30:00.000Z',
  }
}

function createQuery(
  listOpenTickets = async (): Promise<readonly TrackedTicket[]> => [
    openTicket(409),
    openTicket(601),
  ],
): GetExecutionBoard {
  return new GetExecutionBoard(
    new BoardSourceLoader({
      listEpicSummaries: async () => [],
      listExecutionRuns: async () => [
        RUN,
        { ...RUN, runId: 'run-412', issueNumber: 412, epicSlug: 'software-factory-ux' },
        { ...RUN, runId: 'run-413', issueNumber: 413 },
      ],
      listTicketsByNumbers: async () => [
        {
          number: 413,
          title: 'Finished',
          state: 'closed',
          url: 'https://example.test/issues/413',
          labels: [],
          assignees: [],
          updatedAt: '2026-11-28T11:30:00.000Z',
        },
      ],
      listChangeRequestsForTickets: async () => [],
    }),
    new TicketsToBuildLoader({
      listEpicSummaries: async () => [],
      listDeliverables: async () => [],
      listOpenTickets,
      listChangeRequestsForTickets: async () => [],
    }),
  )
}

function runIdsOf(board: ExecutionBoard): readonly string[] {
  return board.columns.flatMap((column) => column.runs).map((run) => run.runId)
}

describe('GetExecutionBoard', () => {
  it('returns the runs of all unfinished tickets when no epic is requested', async () => {
    const { board } = await createQuery().execute({})

    expect(runIdsOf(board)).toStrictEqual(['run-409', 'run-412'])
  })

  it('returns the open tickets without a run as tickets to build', async () => {
    const { board } = await createQuery().execute({})

    expect(board.ticketsToBuild.map((ticket) => ticket.issueNumber)).toStrictEqual([601])
  })

  it('returns only the runs of the requested epic', async () => {
    const { board } = await createQuery().execute({ epicSlug: 'software-factory-ux' })

    expect(runIdsOf(board)).toStrictEqual(['run-412'])
  })

  it('returns the runs with the reason when the open tickets are unavailable', async () => {
    const { board } = await createQuery(
      vi.fn().mockRejectedValue(new IssueTrackerUnavailableError('no network')),
    ).execute({})

    expect(runIdsOf(board)).toStrictEqual(['run-409', 'run-412'])
    expect(board.issueTrackerUnavailableReason).toBe('Issue tracker is unavailable: no network')
  })
})
