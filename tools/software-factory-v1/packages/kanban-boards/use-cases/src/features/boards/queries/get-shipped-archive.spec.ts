import { describe, expect, it } from 'vitest'
import { BoardSourceLoader, GetShippedArchive } from '../../../index'

function createLoader(): BoardSourceLoader {
  return new BoardSourceLoader({
    listEpicSummaries: async () => [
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

describe('GetShippedArchive', () => {
  it('returns shipped epics from the board source loader', async () => {
    const result = await new GetShippedArchive(createLoader()).execute({})

    expect(result.archive.epics).toHaveLength(1)
  })

  it('caps the returned shipped epics to the requested limit', async () => {
    const result = await new GetShippedArchive(createLoader()).execute({ limit: 0 })

    expect(result.archive.epics).toHaveLength(0)
  })
})
