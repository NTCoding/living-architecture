import { describe, expect, it } from 'vitest'
import { BoardSourceLoader } from '../data-access/boards/board-source-loader'
import { GetShippedArchive } from './get-shipped-archive'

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
  it('returns every shipped epic when no limit is requested', async () => {
    const result = await new GetShippedArchive(createLoader()).execute({})

    expect(result.archive.epics.map((epic) => epic.slug)).toStrictEqual(['phase-12'])
  })

  it('returns no more epics than the requested limit', async () => {
    const result = await new GetShippedArchive(createLoader()).execute({ limit: 0 })

    expect(result.archive.epics).toStrictEqual([])
  })
})
