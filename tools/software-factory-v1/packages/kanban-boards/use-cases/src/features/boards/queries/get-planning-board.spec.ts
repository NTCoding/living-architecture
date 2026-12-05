import { describe, expect, it } from 'vitest'
import { BoardSourceLoader, GetPlanningBoard } from '../../../index'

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
  it('returns five grouped columns when requested in 5-grouped mode', async () => {
    const result = await new GetPlanningBoard(createLoader()).execute({ grouping: '5-grouped' })

    expect(result.board.columns).toHaveLength(5)
  })
})
