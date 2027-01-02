import { describe, expect, it } from 'vitest'
import { BoardSourceLoader } from '../data-access/boards/board-source-loader'
import { GetAllEpicsBoard } from './get-all-epics-board'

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
  it('returns every active epic when no epics are requested', async () => {
    const result = await new GetAllEpicsBoard(createLoader()).execute({})

    expect(result.board.planning.map((card) => card.slug)).toStrictEqual(['software-factory-ux'])
  })

  it('leaves out an epic that is not requested', async () => {
    const result = await new GetAllEpicsBoard(createLoader()).execute({ epicSlugs: ['unknown'] })

    expect(result.board.planning).toStrictEqual([])
  })
})
