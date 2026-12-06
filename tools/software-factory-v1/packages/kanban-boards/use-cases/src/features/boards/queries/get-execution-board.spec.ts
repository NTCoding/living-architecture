import { describe, expect, it } from 'vitest'
import { BoardSourceLoader, GetExecutionBoard } from '../../../index'

function createLoader(): BoardSourceLoader {
  return new BoardSourceLoader({
    listEpicSummaries: async () => [],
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

describe('GetExecutionBoard', () => {
  it('returns active runs placed into their execution board columns', async () => {
    const result = await new GetExecutionBoard(createLoader()).execute({})

    expect(result.board.columns[2]?.runs).toHaveLength(1)
  })

  it('filters execution board runs by epicSlug', async () => {
    const result = await new GetExecutionBoard(createLoader()).execute({ epicSlug: 'other' })

    expect(result.board.columns[2]?.runs).toHaveLength(0)
  })

  it('queries linked issue numbers while excluding runs with closed tickets', async () => {
    const askedForNumbers: (readonly number[])[] = []
    const loader = new BoardSourceLoader({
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

    const board = await new GetExecutionBoard(loader).execute({})

    expect(askedForNumbers).toStrictEqual([[409, 412]])
    expect(
      board.board.columns.flatMap((column) => column.runs).map((run) => run.runId),
    ).toStrictEqual(['run-412'])
  })
})
