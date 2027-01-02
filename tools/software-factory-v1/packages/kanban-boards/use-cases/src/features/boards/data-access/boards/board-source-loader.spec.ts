import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import {
  IssueTrackerUnavailableError,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it, vi } from 'vitest'
import type { BoardSources } from '../../queries/board-sources'
import { BoardSourceLoader } from './board-source-loader'

class IssueResolutionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'IssueResolutionError'
  }
}

const EPIC: EpicSummary = {
  slug: 'extraction-workflows',
  code: 'EP-13',
  title: 'Extraction workflows',
  summary: 'Rebuild an extracted graph.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [405, 422],
  updatedAt: '2026-11-30T09:51:14.287Z',
}

const RUN: ExecutionRunSummary = {
  runId: 'run-422',
  issueNumber: 422,
  epicSlug: 'extraction-workflows',
  title: 'Run',
  status: 'queued',
  boardColumn: 'queued',
  totalDurationSeconds: 10,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-30T09:00:00.000Z',
}

const TICKET: TrackedTicket = {
  number: 405,
  title: 'Found',
  state: 'closed',
  url: 'https://example.test/issues/405',
  labels: [],
  assignees: [],
  updatedAt: '2026-11-30T09:00:00.000Z',
}

async function listTicketsWithout422(
  numbers: readonly number[],
): Promise<readonly TrackedTicket[]> {
  if (numbers.includes(422)) {
    throw new IssueResolutionError('Could not resolve to an issue')
  }
  return [TICKET].filter((ticket) => numbers.includes(ticket.number))
}

function createLoader(sources: Partial<BoardSources>): BoardSourceLoader {
  return new BoardSourceLoader({
    listEpicSummaries: async () => [],
    listExecutionRuns: async () => [],
    listTicketsByNumbers: async () => [],
    listChangeRequestsForTickets: async () => [],
    ...sources,
  })
}

describe('BoardSourceLoader', () => {
  describe('loadPlanningBoard', () => {
    it('loads every epic', async () => {
      const loader = createLoader({ listEpicSummaries: async () => [EPIC] })

      expect(await loader.loadPlanningBoard()).toStrictEqual({ epics: [EPIC] })
    })
  })

  describe('loadAllEpicsBoard', () => {
    it('requests the tickets of the given epics only', async () => {
      const listTicketsByNumbers = vi.fn(async () => [TICKET])
      const loader = createLoader({
        listEpicSummaries: async () => [
          EPIC,
          { ...EPIC, slug: 'factory-ux', githubIssueNumbers: [501, 501] },
        ],
        listTicketsByNumbers,
      })

      await loader.loadAllEpicsBoard(['factory-ux'])

      expect(listTicketsByNumbers.mock.calls).toStrictEqual([[[501]]])
    })

    it('loads the epics with the reason when the tracker is unavailable', async () => {
      const unavailable = new IssueTrackerUnavailableError('no network')
      const reportUnresolvedIssueNumbers = vi.fn()
      const loader = createLoader({
        listEpicSummaries: async () => [EPIC],
        listTicketsByNumbers: vi.fn().mockRejectedValue(unavailable),
        resolveTicketsIndividually: true,
        reportUnresolvedIssueNumbers,
        listChangeRequestsForTickets: vi.fn().mockRejectedValue(unavailable),
      })

      const snapshot = await loader.loadAllEpicsBoard()

      expect(snapshot.epics).toStrictEqual([EPIC])
      expect(snapshot.issueTrackerUnavailableReason).toBe(
        'Issue tracker is unavailable: no network',
      )
      expect(reportUnresolvedIssueNumbers).not.toHaveBeenCalled()
    })

    it('fails when the change requests fail for another reason', async () => {
      const loader = createLoader({
        listEpicSummaries: async () => [EPIC],
        listChangeRequestsForTickets: vi
          .fn()
          .mockRejectedValue(new IssueResolutionError('Unexpected answer')),
      })

      await expect(loader.loadAllEpicsBoard()).rejects.toThrow('Unexpected answer')
    })

    it('requests no tickets when no epic has an issue number', async () => {
      const listTicketsByNumbers = vi.fn(async () => [TICKET])
      const loader = createLoader({
        listEpicSummaries: async () => [{ ...EPIC, githubIssueNumbers: [] }],
        listTicketsByNumbers,
      })

      await loader.loadAllEpicsBoard()

      expect(listTicketsByNumbers).not.toHaveBeenCalled()
    })

    it('loads the tickets that exist when another ticket does not exist', async () => {
      const loader = createLoader({
        listEpicSummaries: async () => [EPIC],
        listTicketsByNumbers: listTicketsWithout422,
        resolveTicketsIndividually: true,
      })

      const { tickets } = await loader.loadAllEpicsBoard()

      expect(tickets).toStrictEqual([TICKET])
    })

    it('reports the marker file that contains an issue number without an issue', async () => {
      const reported: string[] = []
      const loader = createLoader({
        listEpicSummaries: async () => [EPIC],
        listTicketsByNumbers: listTicketsWithout422,
        resolveTicketsIndividually: true,
        reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
      })

      await loader.loadAllEpicsBoard()

      expect(reported).toStrictEqual([
        "marker.yml githubIssueNumbers for epic 'extraction-workflows' names GitHub issue 422, which this repository does not have.",
      ])
    })

    it('reports nothing when every ticket exists', async () => {
      const reportUnresolvedIssueNumbers = vi.fn()
      const loader = createLoader({
        listEpicSummaries: async () => [{ ...EPIC, githubIssueNumbers: [405] }],
        listTicketsByNumbers: listTicketsWithout422,
        resolveTicketsIndividually: true,
        reportUnresolvedIssueNumbers,
      })

      await loader.loadAllEpicsBoard()

      expect(reportUnresolvedIssueNumbers).not.toHaveBeenCalled()
    })
  })

  describe('loadExecutionBoard', () => {
    it('requests the tickets of the runs of the given epic only', async () => {
      const listTicketsByNumbers = vi.fn(async () => [TICKET])
      const loader = createLoader({
        listExecutionRuns: async () => [
          RUN,
          { ...RUN, runId: 'run-501', issueNumber: 501, epicSlug: 'factory-ux' },
        ],
        listTicketsByNumbers,
      })

      await loader.loadExecutionBoard('factory-ux')

      expect(listTicketsByNumbers.mock.calls).toStrictEqual([[[501]]])
    })

    it('loads the run of an issue that does not exist', async () => {
      const loader = createLoader({
        listExecutionRuns: async () => [RUN],
        listTicketsByNumbers: listTicketsWithout422,
        resolveTicketsIndividually: true,
      })

      expect(await loader.loadExecutionBoard()).toStrictEqual({
        runs: [RUN],
        tickets: [],
        changeRequests: [],
      })
    })

    it('reports a missing issue that no epic contains', async () => {
      const reported: string[] = []
      const loader = createLoader({
        listExecutionRuns: async () => [RUN],
        listTicketsByNumbers: listTicketsWithout422,
        resolveTicketsIndividually: true,
        reportUnresolvedIssueNumbers: (lines) => reported.push(...lines),
      })

      await loader.loadExecutionBoard()

      expect(reported).toStrictEqual(['GitHub issue 422 does not exist in this repository.'])
    })
  })

  describe('loadShippedArchive', () => {
    it('requests the tickets of shipped epics only', async () => {
      const listTicketsByNumbers = vi.fn(async () => [TICKET])
      const loader = createLoader({
        listEpicSummaries: async () => [
          EPIC,
          { ...EPIC, slug: 'phase-12', archiveState: 'shipped', githubIssueNumbers: [380] },
        ],
        listTicketsByNumbers,
      })

      await loader.loadShippedArchive()

      expect(listTicketsByNumbers.mock.calls).toStrictEqual([[[380]]])
    })
  })
})
