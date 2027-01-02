import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it, vi } from 'vitest'
import type {
  TelemetryAttributionEpic,
  TelemetryAttributionTicket,
} from '../../queries/execution-telemetry-sources'
import { ExecutionTelemetryLoader } from './execution-telemetry-loader'

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-10-26T19:30:00.000Z',
}

const EPIC: TelemetryAttributionEpic = {
  slug: 'software-factory-ux',
  githubIssueNumbers: [501, 502],
}

const TICKET: TelemetryAttributionTicket = {
  number: 501,
  title: 'Living CAD shell, navy command bar and X-axis ruler',
  url: 'https://github.com/NTCoding/living-architecture/issues/501',
  state: 'closed',
}

class UnreadableTicketError extends Error {
  constructor() {
    super('The ticket is unreadable')
    this.name = 'UnreadableTicketError'
  }
}

describe('ExecutionTelemetryLoader', () => {
  it('returns the recorded runs when there are no attribution sources', async () => {
    const loader = new ExecutionTelemetryLoader({ listRunSummaries: async () => [RUN] })

    expect((await loader.loadRunSummaries()).runs).toStrictEqual([RUN])
  })

  it('attributes a run to the epic with the ticket of its issue', async () => {
    const loader = new ExecutionTelemetryLoader({
      listRunSummaries: async () => [RUN],
      attribution: {
        listEpics: async () => [EPIC],
        listTicketsByNumbers: async (numbers) =>
          [TICKET].filter((ticket) => numbers.includes(ticket.number)),
      },
    })

    expect((await loader.loadRunSummaries()).runs).toStrictEqual([
      {
        ...RUN,
        epicSlug: 'software-factory-ux',
        title: 'Living CAD shell, navy command bar and X-axis ruler',
        issueUrl: 'https://github.com/NTCoding/living-architecture/issues/501',
        issueClosed: true,
      },
    ])
  })

  it('requests no tickets when there are no runs', async () => {
    const listTicketsByNumbers = vi.fn(async () => [TICKET])
    const loader = new ExecutionTelemetryLoader({
      listRunSummaries: async () => [],
      attribution: { listEpics: async () => [EPIC], listTicketsByNumbers },
    })

    await loader.loadRunSummaries()

    expect(listTicketsByNumbers).not.toHaveBeenCalled()
  })

  it('returns a run without a title when its ticket is unreadable', async () => {
    const loader = new ExecutionTelemetryLoader({
      listRunSummaries: async () => [RUN],
      attribution: {
        listEpics: async () => [EPIC],
        listTicketsByNumbers: vi.fn().mockRejectedValue(new UnreadableTicketError()),
      },
    })

    expect((await loader.loadRunSummaries()).runs).toStrictEqual([
      { ...RUN, epicSlug: 'software-factory-ux' },
    ])
  })
})
