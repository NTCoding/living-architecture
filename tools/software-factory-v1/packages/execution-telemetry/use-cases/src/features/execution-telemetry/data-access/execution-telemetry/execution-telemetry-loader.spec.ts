import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import type {
  TelemetryAttributionEpic,
  TelemetryAttributionTicket,
} from '../../queries/execution-telemetry-snapshot'
import { ExecutionTelemetryLoader } from './execution-telemetry-loader'

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  hasAnomaly: false,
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
}

function createLoader(
  epics: readonly TelemetryAttributionEpic[],
  tickets: readonly TelemetryAttributionTicket[] = [],
  runs: readonly ExecutionRunSummary[] = [RUN],
): ExecutionTelemetryLoader {
  return new ExecutionTelemetryLoader({
    listRunSummaries: async () => runs,
    attribution: {
      listEpics: async () => epics,
      listTicketsByNumbers: async (numbers) =>
        tickets.filter((ticket) => numbers.includes(ticket.number)),
    },
  })
}

describe('ExecutionTelemetryLoader', () => {
  it('returns raw runs unchanged when no attribution sources are configured', async () => {
    const loader = new ExecutionTelemetryLoader({
      listRunSummaries: async () => [RUN],
    })

    expect((await loader.loadRunSummaries()).runs).toStrictEqual([RUN])
  })

  it('attaches epic slug with ticket metadata to a run linked to an epic issue', async () => {
    const loader = createLoader([EPIC], [TICKET])

    const { runs } = await loader.loadRunSummaries()

    expect(runs[0]?.epicSlug).toBe('software-factory-ux')
    expect(runs[0]?.title).toBe('Living CAD shell, navy command bar and X-axis ruler')
    expect(runs[0]?.issueUrl).toBe('https://github.com/NTCoding/living-architecture/issues/501')
  })

  it('names a run after its ticket even when the epic is unknown', async () => {
    const loader = createLoader([], [TICKET])

    const { runs } = await loader.loadRunSummaries()

    expect(runs[0]?.epicSlug).toBeUndefined()
    expect(runs[0]?.title).toBe('Living CAD shell, navy command bar and X-axis ruler')
  })

  it('leaves a run untouched when neither epic nor ticket matches', async () => {
    const loader = createLoader([])

    const { runs } = await loader.loadRunSummaries()

    expect(runs[0]).toStrictEqual(RUN)
  })

  it('skips ticket lookup when there are no runs', async () => {
    const asked: (readonly number[])[] = []
    const loader = new ExecutionTelemetryLoader({
      listRunSummaries: async () => [],
      attribution: {
        listEpics: async () => [EPIC],
        listTicketsByNumbers: async (numbers) => {
          asked.push(numbers)
          return [TICKET]
        },
      },
    })

    expect((await loader.loadRunSummaries()).runs).toStrictEqual([])
    expect(asked).toStrictEqual([])
  })
})
