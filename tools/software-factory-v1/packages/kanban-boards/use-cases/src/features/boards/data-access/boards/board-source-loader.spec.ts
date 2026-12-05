import { describe, expect, it } from 'vitest'
import { BoardSourceLoader } from './board-source-loader'

class IssueResolutionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'IssueResolutionError'
  }
}

describe('BoardSourceLoader', () => {
  it('skips issue tracker lookups when neither epics nor runs reference issue numbers', async () => {
    const askedForTickets: (readonly number[])[] = []
    const askedForChangeRequests: (readonly number[])[] = []
    const loader = new BoardSourceLoader({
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

    const board = await loader.loadBoardData()
    const execution = await loader.loadExecutionBoardData()
    const archive = await loader.loadShippedArchiveData()

    expect(board.epics).toStrictEqual([])
    expect(execution.runs).toStrictEqual([])
    expect(archive.epics).toStrictEqual([])
    expect([askedForTickets, askedForChangeRequests]).toStrictEqual([[], []])
  })

  it('reports unresolved epic marker issues while retaining resolved tickets during individual resolution', async () => {
    const reported: string[] = []
    const loader = new BoardSourceLoader({
      listEpicSummaries: async () => [
        {
          slug: 'ep',
          code: 'EP-1',
          title: 'Ep',
          summary: 'S',
          stage: 'planning-complete',
          archiveState: 'active',
          openThreadCount: 0,
          unreadAgentEditCount: 0,
          activeDocType: 'prd',
          githubIssueNumbers: [405, 422],
          updatedAt: '2026-11-30T09:51:14.287Z',
        },
      ],
      listExecutionRuns: async () => [],
      resolveTicketsIndividually: true,
      reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
      listTicketsByNumbers: async (numbers) => {
        if (numbers.includes(422)) {
          throw new IssueResolutionError('Could not resolve to an issue')
        }
        return [
          {
            number: 405,
            title: 'Found',
            state: 'closed',
            url: 'https://example.test/issues/405',
            labels: [],
            updatedAt: '2026-11-30T09:00:00.000Z',
          },
        ]
      },
      listChangeRequestsForTickets: async () => [],
    })

    const data = await loader.loadBoardData()
    await loader.loadBoardData(['missing'])

    expect(data.tickets.map((ticket) => ticket.number)).toStrictEqual([405])
    expect(reported).toStrictEqual([
      "marker.yml githubIssueNumbers for epic 'ep' names GitHub issue 422, which this repository does not have.",
    ])
  })

  it('tolerates unresolved issues silently when no reporter callback is configured', async () => {
    const loader = new BoardSourceLoader({
      listEpicSummaries: async () => [],
      listExecutionRuns: async () => [
        {
          runId: 'run-422',
          issueNumber: 422,
          epicSlug: 'ep',
          title: 'Run',
          status: 'queued',
          boardColumn: 'queued',
          totalDurationSeconds: 10,
          hasAnomaly: false,
          steps: [],
          verdicts: [],
          updatedAt: '2026-11-30T09:00:00.000Z',
        },
      ],
      resolveTicketsIndividually: true,
      listTicketsByNumbers: async (numbers) => {
        if (numbers.includes(422)) {
          throw new IssueResolutionError('Could not resolve to an issue')
        }
        return []
      },
      listChangeRequestsForTickets: async () => [],
    })

    const execution = await loader.loadExecutionBoardData()

    expect(execution.tickets).toStrictEqual([])
  })

  it('formats an unlinked missing issue without naming a marker file', async () => {
    const reported: string[] = []
    const loader = new BoardSourceLoader({
      listEpicSummaries: async () => [],
      listExecutionRuns: async () => [
        {
          runId: 'run-422',
          issueNumber: 422,
          epicSlug: 'ep',
          title: 'Run',
          status: 'queued',
          boardColumn: 'queued',
          totalDurationSeconds: 10,
          hasAnomaly: false,
          steps: [],
          verdicts: [],
          updatedAt: '2026-11-30T09:00:00.000Z',
        },
      ],
      resolveTicketsIndividually: true,
      reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
      listTicketsByNumbers: async (numbers) => {
        if (numbers.includes(422)) {
          throw new IssueResolutionError('Could not resolve to an issue')
        }
        return []
      },
      listChangeRequestsForTickets: async () => [],
    })

    await loader.loadExecutionBoardData()

    expect(reported).toStrictEqual(['GitHub issue 422 does not exist in this repository.'])
  })

  it('reports nothing when all individually resolved tickets succeed', async () => {
    const reported: string[] = []
    const loader = new BoardSourceLoader({
      listEpicSummaries: async () => [
        {
          slug: 'ep',
          code: 'EP-1',
          title: 'Ep',
          summary: 'S',
          stage: 'planning-complete',
          archiveState: 'shipped',
          openThreadCount: 0,
          unreadAgentEditCount: 0,
          activeDocType: 'prd',
          githubIssueNumbers: [405],
          updatedAt: '2026-11-30T09:51:14.287Z',
        },
      ],
      listExecutionRuns: async () => [],
      resolveTicketsIndividually: true,
      reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
      listTicketsByNumbers: async () => [],
      listChangeRequestsForTickets: async () => [],
    })

    await loader.loadShippedArchiveData()

    expect(reported).toStrictEqual([])
  })
})
