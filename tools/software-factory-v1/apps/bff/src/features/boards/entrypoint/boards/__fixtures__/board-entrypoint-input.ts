import {
  InMemoryTelemetryStorageClient,
  RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { IssueTrackerReader } from '@software-factory/issue-tracking-use-cases'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import {
  EpicListLoader,
  InMemoryPlanningStorageClient,
  ListEpics,
} from '@software-factory/planning-use-cases'
import type { EpicSnapshot } from '@software-factory/planning-published-language'
import { vi } from 'vitest'
import type { BoardsEntrypointInput } from '../entrypoint'

export const EPIC: EpicSnapshot = {
  slug: 'riviere-extraction-workflows-v1',
  code: 'EP-13',
  title: 'Riviere Extraction Workflows V1',
  summary: 'Rebuild an extracted graph inside a codebase.',
  stage: 'planning-complete',
  archiveState: 'active',
  githubIssueNumbers: [405, 422],
  updatedAt: '2026-11-30T09:51:14.287Z',
}

export const MISSING_ISSUE_LINE =
  "marker.yml githubIssueNumbers for epic 'riviere-extraction-workflows-v1' names GitHub issue 422, which this repository does not have."

const TICKET: TrackedTicket = {
  number: 405,
  title: 'Introduce ExtractionStage and graph extraction services',
  state: 'open',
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

class MissingIssueError extends Error {
  constructor(issueNumber: number) {
    super(`'gh issue view ${String(issueNumber)}' exited with 1: Could not resolve to an issue.`)
    this.name = 'MissingIssueError'
  }
}

class UnexpectedBoardFailureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnexpectedBoardFailureError'
  }
}

export const issueTracker: IssueTrackerReader = {
  loadTicketsByMilestone: async () => ({ tickets: [TICKET] }),
  loadTicketsByNumbers: async (numbers) => {
    if (numbers.includes(422)) {
      throw new MissingIssueError(422)
    }
    return { tickets: [TICKET].filter((ticket) => numbers.includes(ticket.number)) }
  },
  loadOpenChangeRequests: async () => ({ changeRequests: [] }),
  loadChangeRequestsForTickets: async () => ({ changeRequests: [] }),
}

export function listEpicsOf(epics: readonly EpicSnapshot[]): ListEpics {
  return new ListEpics(
    new EpicListLoader(
      new InMemoryPlanningStorageClient({
        epics,
        documents: [],
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: {},
      }),
    ),
  )
}

export function failingListEpics(): ListEpics {
  const storage = new InMemoryPlanningStorageClient()
  vi.spyOn(storage, 'listEpicRecords').mockRejectedValue(
    new UnexpectedBoardFailureError('storage failed'),
  )
  return new ListEpics(new EpicListLoader(storage))
}

export function createBoardEntrypointInput(
  overrides: Partial<BoardsEntrypointInput> = {},
): BoardsEntrypointInput {
  return {
    listEpics: listEpicsOf([EPIC]),
    telemetry: new RecordedRunLoader(
      new InMemoryTelemetryStorageClient({
        runs: [RUN],
        spansByRun: {},
        toolCallsByRun: {},
        transcriptsByRun: {},
      }),
    ),
    issueTracker,
    reportUnresolvedIssueNumbers: () => undefined,
    ...overrides,
  }
}
