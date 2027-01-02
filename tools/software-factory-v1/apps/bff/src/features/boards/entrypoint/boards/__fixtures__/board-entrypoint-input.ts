import {
  InMemoryTelemetryStorageClient,
  RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import {
  GitHubCliClient,
  GitHubCliIssueTrackerLoader,
  StandInGh,
  type StandInGhIssueRecord,
} from '@software-factory/issue-tracking-use-cases'
import {
  EpicListLoader,
  EpicWorkspaceLoader,
  GetEpicDeliveryPlan,
  InMemoryPlanningStorageClient,
  ListEpics,
} from '@software-factory/planning-use-cases'
import { DocumentRevision, type EpicSnapshot } from '@software-factory/planning-published-language'
import { vi } from 'vitest'
import type { BoardsEntrypointInput, ExecutionBoardEntrypointInput } from '../entrypoint'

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

const RUN: ExecutionRunSummary = {
  runId: 'issue-405-1',
  issueNumber: 405,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-30T09:30:00.000Z',
}

class UnexpectedBoardFailureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnexpectedBoardFailureError'
  }
}

function openIssue(number: number, title: string): StandInGhIssueRecord {
  return {
    number,
    title,
    state: 'OPEN',
    url: `https://github.com/NTCoding/living-architecture/issues/${String(number)}`,
    labels: [{ name: 'software-factory' }],
    assignees: [],
    updatedAt: '2026-11-30T09:00:00.000Z',
    body: '',
    milestone: null,
  }
}

export const issueTracker = new GitHubCliIssueTrackerLoader(
  new GitHubCliClient(
    StandInGh.fromRecords({
      issues: [
        openIssue(405, 'Introduce ExtractionStage and graph extraction services'),
        openIssue(406, 'Write the log of a workflow'),
      ],
      pullRequests: [],
      milestones: [],
      closedMilestones: [],
      branches: [],
      labels: ['software-factory'],
    }),
  ),
)

const DELIVERY_PLAN = [
  '### M1: One',
  '#### D1.1: Load the workflow (#405)',
  '#### D1.2: Write the log (#406)',
  '- Dependencies: D1.1',
].join('\n')

function storageOf(epics: readonly EpicSnapshot[]): InMemoryPlanningStorageClient {
  return new InMemoryPlanningStorageClient({
    epics,
    documents: epics.map((epic) => ({
      epicSlug: epic.slug,
      docType: 'delivery',
      title: 'Delivery Plan',
      markdown: DELIVERY_PLAN,
      revision: DocumentRevision.fromContent(DELIVERY_PLAN).toString(),
      status: 'approved',
      updatedAt: '2026-11-30T09:00:00.000Z',
    })),
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: {},
  })
}

export function listEpicsOf(epics: readonly EpicSnapshot[]): ListEpics {
  return new ListEpics(new EpicListLoader(storageOf(epics)))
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

export function createExecutionBoardEntrypointInput(
  overrides: Partial<BoardsEntrypointInput> = {},
): ExecutionBoardEntrypointInput {
  return {
    boards: createBoardEntrypointInput(overrides),
    getEpicDeliveryPlan: new GetEpicDeliveryPlan(new EpicWorkspaceLoader(storageOf([EPIC]))),
  }
}
