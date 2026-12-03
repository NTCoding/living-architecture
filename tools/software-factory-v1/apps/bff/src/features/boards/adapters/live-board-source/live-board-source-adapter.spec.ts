import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ExecutionRunsQueryModel } from '@software-factory/execution-telemetry-use-cases'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicListQueryModel } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { LiveBoardSourceAdapter } from './live-board-source-adapter'

const EPIC: EpicSummary = {
  slug: 'riviere-extraction-workflows-v1',
  code: 'EP-13',
  title: 'Riviere Extraction Workflows V1',
  summary: 'Rebuild an extracted graph inside a codebase.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [405, 422],
  updatedAt: '2026-11-30T09:51:14.287Z',
}

const TICKET: TrackedTicket = {
  number: 405,
  title: 'Introduce ExtractionStage and graph extraction services',
  state: 'closed',
  url: 'https://github.com/NTCoding/living-architecture/issues/405',
  labels: ['software-factory'],
  updatedAt: '2026-11-30T09:00:00.000Z',
}

const RUN: ExecutionRunSummary = {
  runId: 'issue-405-1',
  issueNumber: 405,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-30T09:30:00.000Z',
}

class StubEpicList {
  constructor(private readonly epics: readonly EpicSummary[]) {}

  async execute(): Promise<EpicListQueryModel> {
    return { epics: this.epics }
  }
}

class StubExecutionRuns {
  constructor(private readonly runs: readonly ExecutionRunSummary[]) {}

  async execute(): Promise<ExecutionRunsQueryModel> {
    return { runs: this.runs }
  }
}

class StubIssueTracker implements IssueTrackerPort {
  constructor(
    private readonly tickets: readonly TrackedTicket[],
    private readonly missingNumbers: readonly number[] = [],
  ) {}

  async listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]> {
    return this.tickets.filter((ticket) => ticket.milestoneTitle === milestoneName)
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    const missingNumber = numbers.find((number) => this.missingNumbers.includes(number))
    if (missingNumber !== undefined) {
      throw new MissingIssueError(missingNumber)
    }
    return this.tickets.filter((ticket) => numbers.includes(ticket.number))
  }

  async listOpenChangeRequests(): Promise<readonly ChangeRequest[]> {
    return []
  }

  async listChangeRequestsForTickets(): Promise<readonly ChangeRequest[]> {
    return []
  }
}

class MissingIssueError extends Error {
  constructor(issueNumber: number) {
    super(`'gh issue view ${String(issueNumber)}' exited with 1: Could not resolve to an issue.`)
    this.name = 'MissingIssueError'
  }
}

function createAdapter(
  epics: readonly EpicSummary[],
  missingNumbers: readonly number[] = [],
): { readonly adapter: LiveBoardSourceAdapter; readonly reported: readonly string[] } {
  const reported: string[] = []
  const adapter = new LiveBoardSourceAdapter(
    new StubEpicList(epics),
    new StubExecutionRuns([RUN]),
    new StubIssueTracker([TICKET], missingNumbers),
    { reportUnresolvedIssueNumbers: (lines) => reported.push(...lines) },
  )
  return { adapter, reported }
}

describe('LiveBoardSourceAdapter', () => {
  it('returns the tickets it could resolve and names the artefact that claims a missing issue', async () => {
    const { adapter, reported } = createAdapter([EPIC], [422])

    const tickets = await adapter.listTicketsByNumbers([405, 422])

    expect(tickets).toStrictEqual([TICKET])
    expect(reported).toStrictEqual([
      "marker.yml githubIssueNumbers for epic 'riviere-extraction-workflows-v1' names GitHub issue 422, which this repository does not have.",
    ])
  })

  it('reports a missing issue that no epic claims without blaming the marker file', async () => {
    const { adapter, reported } = createAdapter([], [422])

    await adapter.listTicketsByNumbers([422])

    expect(reported).toStrictEqual(['GitHub issue 422 does not exist in this repository.'])
  })

  it('reports nothing and reads the tracker once per issue while every issue resolves', async () => {
    const { adapter, reported } = createAdapter([EPIC])

    expect(await adapter.listTicketsByNumbers([405])).toStrictEqual([TICKET])
    expect(reported).toStrictEqual([])
  })

  it('reads the epic summaries and the execution runs the board projects', async () => {
    const { adapter } = createAdapter([EPIC])

    expect(await adapter.listEpicSummaries()).toStrictEqual([EPIC])
    expect(await adapter.listExecutionRuns()).toStrictEqual([RUN])
  })

  it('asks the issue tracker for the change requests of every given ticket', async () => {
    const { adapter } = createAdapter([EPIC])

    expect(await adapter.listChangeRequestsForTickets([405])).toStrictEqual([])
  })

  it('writes an unresolved issue to stderr when no reporter is injected', async () => {
    const adapter = new LiveBoardSourceAdapter(
      new StubEpicList([EPIC]),
      new StubExecutionRuns([]),
      new StubIssueTracker([], [422]),
    )
    const written: string[] = []
    const originalError = console.error
    console.error = (line: string) => {
      written.push(line)
    }
    try {
      await adapter.listTicketsByNumbers([422])
    } finally {
      console.error = originalError
    }

    expect(written).toStrictEqual([
      "marker.yml githubIssueNumbers for epic 'riviere-extraction-workflows-v1' names GitHub issue 422, which this repository does not have.",
    ])
  })
})
