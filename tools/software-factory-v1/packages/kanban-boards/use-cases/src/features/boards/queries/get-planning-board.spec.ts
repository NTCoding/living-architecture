import { describe, expect, it } from 'vitest'
import { BoardSourceLoader } from '../data-access/boards/board-source-loader'
import { GetPlanningBoard } from './get-planning-board'

function createLoader(): BoardSourceLoader {
  return new BoardSourceLoader({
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
    ],
    listExecutionRuns: async () => [],
    listTicketsByNumbers: async () => [],
    listChangeRequestsForTickets: async () => [],
  })
}

describe('GetPlanningBoard', () => {
  it('returns the epics in the columns of the requested grouping', async () => {
    const result = await new GetPlanningBoard(createLoader()).execute({ grouping: '5-grouped' })

    expect(
      result.board.columns.map((column) => [column.id, ...column.cards.map((card) => card.slug)]),
    ).toStrictEqual([
      ['discovery'],
      ['prd', 'software-factory-ux'],
      ['architecture'],
      ['delivery'],
      ['tasks'],
    ])
  })
})
