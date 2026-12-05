import { describe, expect, it } from 'vitest'
import { BoardSourceLoader, GetAllEpicsBoard } from '../../../index'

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
    listExecutionRuns: async () => [],
    listTicketsByNumbers: async () => [],
    listChangeRequestsForTickets: async () => [],
  })
}

describe('GetAllEpicsBoard', () => {
  it('returns active planning epics from the board source loader', async () => {
    const result = await new GetAllEpicsBoard(createLoader()).execute({})

    expect(result.board.planning).toHaveLength(1)
  })

  it('filters epics by the requested epicSlugs list', async () => {
    const result = await new GetAllEpicsBoard(createLoader()).execute({ epicSlugs: ['unknown'] })

    expect(result.board.planning).toHaveLength(0)
  })
})
