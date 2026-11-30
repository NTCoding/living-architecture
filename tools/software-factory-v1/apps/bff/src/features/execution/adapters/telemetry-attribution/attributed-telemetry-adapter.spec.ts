import type { ExecutionTelemetryPort } from '@software-factory/execution-telemetry-domain-model'
import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import type { EpicListQueryModel, ListEpicsInput } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { AttributedTelemetryAdapter } from './attributed-telemetry-adapter'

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

const EPIC: EpicSummary = {
  slug: 'software-factory-ux',
  code: 'EP-15',
  title: 'Software Factory UX',
  summary: 'Collaborative PRD workspace.',
  stage: 'prd-approval',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [501, 502],
  updatedAt: '2026-11-28T10:15:00.000Z',
}

class StubTelemetry implements ExecutionTelemetryPort {
  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    return [RUN]
  }

  async getRunSpansAndTokens(): Promise<RunSpansAndTokens | null> {
    return { runId: RUN.runId, totalTokens: 0, spans: [] }
  }

  async getRunToolCalls(): Promise<RunToolCalls | null> {
    return { runId: RUN.runId, totalCalls: 0, calls: [] }
  }

  async getRunTranscripts(runId: string, agentId?: string): Promise<RunTranscripts | null> {
    if (agentId === undefined) {
      return { runId, messages: [] }
    }
    return {
      runId,
      messages: [{ agentId, role: 'user', content: 'hello', createdAt: RUN.updatedAt }],
    }
  }
}

class EmptyTelemetry implements ExecutionTelemetryPort {
  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    return []
  }

  async getRunSpansAndTokens(): Promise<RunSpansAndTokens | null> {
    return null
  }

  async getRunToolCalls(): Promise<RunToolCalls | null> {
    return null
  }

  async getRunTranscripts(): Promise<RunTranscripts | null> {
    return null
  }
}

class StubEpicList {
  constructor(private readonly epics: readonly EpicSummary[]) {}

  async execute(input: ListEpicsInput): Promise<EpicListQueryModel> {
    const archived = input.archiveState === 'shipped' ? [] : this.epics
    return { epics: archived }
  }
}

class StubIssueTracker implements IssueTrackerPort {
  constructor(private readonly tickets: readonly TrackedTicket[]) {}

  async listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]> {
    return this.tickets.filter((ticket) => ticket.milestoneTitle === milestoneName)
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    return this.tickets.filter((ticket) => numbers.includes(ticket.number))
  }

  async listOpenChangeRequests() {
    return []
  }

  async listChangeRequestsForTickets() {
    return []
  }
}

const TICKET: TrackedTicket = {
  number: 501,
  title: 'Living CAD shell, navy command bar and X-axis ruler',
  state: 'closed',
  url: 'https://github.com/NTCoding/living-architecture/issues/501',
  labels: ['software-factory'],
  updatedAt: '2026-11-28T09:00:00.000Z',
}

function createAdapter(
  epics: readonly EpicSummary[],
  tickets: readonly TrackedTicket[] = [],
): AttributedTelemetryAdapter {
  return new AttributedTelemetryAdapter(
    new StubTelemetry(),
    new StubEpicList(epics),
    new StubIssueTracker(tickets),
  )
}

describe('AttributedTelemetryAdapter', () => {
  it('adds the epic slug and the ticket title to a run that names an epic issue', async () => {
    const adapter = createAdapter([EPIC], [TICKET])

    const summaries = await adapter.listRunSummaries()

    expect(summaries[0]?.epicSlug).toBe('software-factory-ux')
    expect(summaries[0]?.title).toBe('Living CAD shell, navy command bar and X-axis ruler')
    expect(summaries[0]?.issueUrl).toBe(
      'https://github.com/NTCoding/living-architecture/issues/501',
    )
  })

  it('names a run after its ticket even when the epic is unknown', async () => {
    const adapter = createAdapter([], [TICKET])

    const summaries = await adapter.listRunSummaries()

    expect(summaries[0]?.epicSlug).toBeUndefined()
    expect(summaries[0]?.title).toBe('Living CAD shell, navy command bar and X-axis ruler')
  })

  it('leaves a run that has no epic and no ticket untouched', async () => {
    const adapter = createAdapter([])

    const summaries = await adapter.listRunSummaries()

    expect(summaries[0]).toStrictEqual(RUN)
  })

  it('asks the issue tracker for no tickets when there is no run', async () => {
    const adapter = new AttributedTelemetryAdapter(
      new EmptyTelemetry(),
      new StubEpicList([EPIC]),
      new StubIssueTracker([TICKET]),
    )

    expect(await adapter.listRunSummaries()).toStrictEqual([])
  })

  it('passes the lazy reads through to the telemetry port', async () => {
    const adapter = createAdapter([EPIC])

    expect(await adapter.getRunSpansAndTokens('issue-501-35')).toStrictEqual({
      runId: 'issue-501-35',
      totalTokens: 0,
      spans: [],
    })
    expect(await adapter.getRunToolCalls('issue-501-35')).toStrictEqual({
      runId: 'issue-501-35',
      totalCalls: 0,
      calls: [],
    })
    expect(await adapter.getRunTranscripts('issue-501-35')).toStrictEqual({
      runId: 'issue-501-35',
      messages: [],
    })
  })
})
