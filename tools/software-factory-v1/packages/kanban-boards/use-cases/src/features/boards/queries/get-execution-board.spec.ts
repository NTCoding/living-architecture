import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { describe, expect, it } from 'vitest'
import { BoardSourceLoader } from '../data-access/boards/board-source-loader'
import { GetExecutionBoard } from './get-execution-board'

const RUN: ExecutionRunSummary = {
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
}

function createQuery(): GetExecutionBoard {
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
          updatedAt: '2026-11-28T11:30:00.000Z',
        },
      ],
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

  it('returns only the runs of the requested epic', async () => {
    const { board } = await createQuery().execute({ epicSlug: 'software-factory-ux' })

    expect(runIdsOf(board)).toStrictEqual(['run-412'])
  })
})
