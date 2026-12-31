import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequestsSnapshot,
  IssueTrackerReader,
  TrackedTicketsSnapshot,
} from '@software-factory/issue-tracking-use-cases'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'

export const EPIC: EpicSummary = {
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

export const TICKET: TrackedTicket = {
  number: 405,
  title: 'Introduce ExtractionStage and graph extraction services',
  state: 'closed',
  url: 'https://github.com/NTCoding/living-architecture/issues/405',
  labels: ['software-factory'],
  updatedAt: '2026-11-30T09:00:00.000Z',
}

export const RUN: ExecutionRunSummary = {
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

class MissingIssueError extends Error {
  constructor(issueNumber: number) {
    super(`'gh issue view ${String(issueNumber)}' exited with 1: Could not resolve to an issue.`)
    this.name = 'MissingIssueError'
  }
}

export class UnexpectedBoardFailureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnexpectedBoardFailureError'
  }
}

export function createIssueTracker(
  tickets: readonly TrackedTicket[],
  missingNumbers: readonly number[],
): IssueTrackerReader {
  return {
    loadTicketsByMilestone: async () => ({ tickets }),
    loadTicketsByNumbers: async (numbers): Promise<TrackedTicketsSnapshot> => {
      const missingNumber = numbers.find((number) => missingNumbers.includes(number))
      if (missingNumber !== undefined) {
        throw new MissingIssueError(missingNumber)
      }
      return { tickets: tickets.filter((ticket) => numbers.includes(ticket.number)) }
    },
    loadOpenChangeRequests: async (): Promise<ChangeRequestsSnapshot> => ({ changeRequests: [] }),
    loadChangeRequestsForTickets: async (): Promise<ChangeRequestsSnapshot> => ({
      changeRequests: [],
    }),
  }
}
