import { describe, expect, it } from 'vitest'
import type {
  ExecutionBoardColumn,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  ChangeRequestState,
  TicketState,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { PLANNING_STAGES } from '@software-factory/planning-published-language'
import {
  AllEpicsBoardView,
  ExecutionBoardView,
  PlanningBoardView,
  ShippedArchiveView,
} from '../index'

const SAMPLE_EPICS: readonly EpicSummary[] = [
  {
    slug: 'ep-plan',
    code: 'EP-15',
    title: 'In Planning',
    summary: 'Drafting.',
    stage: 'prd',
    archiveState: 'active',
    openThreadCount: 2,
    unreadAgentEditCount: 1,
    activeDocType: 'prd',
    githubIssueNumbers: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    slug: 'ep-backlog',
    code: 'EP-14',
    title: 'Backlog Epic',
    summary: 'Ready.',
    stage: 'planning-complete',
    archiveState: 'active',
    openThreadCount: 0,
    unreadAgentEditCount: 0,
    activeDocType: 'delivery',
    githubIssueNumbers: [511],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    slug: 'ep-inprog',
    code: 'EP-13',
    title: 'In Progress Epic',
    summary: 'Executing.',
    stage: 'planning-complete',
    archiveState: 'active',
    openThreadCount: 0,
    unreadAgentEditCount: 0,
    activeDocType: 'delivery',
    githubIssueNumbers: [409, 410],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    slug: 'ep-inprog-pr',
    code: 'EP-12',
    title: 'In Progress PR Only',
    summary: 'PR open.',
    stage: 'planning-complete',
    archiveState: 'active',
    openThreadCount: 0,
    unreadAgentEditCount: 0,
    activeDocType: 'delivery',
    githubIssueNumbers: [425],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    slug: 'ep-shipped',
    code: 'EP-11',
    title: 'Shipped Epic',
    summary: 'Done.',
    stage: 'planning-complete',
    archiveState: 'shipped',
    openThreadCount: 0,
    unreadAgentEditCount: 0,
    activeDocType: 'delivery',
    githubIssueNumbers: [380],
    updatedAt: '2026-11-15T10:00:00.000Z',
  },
]

const SAMPLE_RUNS: readonly ExecutionRunSummary[] = [
  {
    runId: 'run-409',
    issueNumber: 409,
    epicSlug: 'ep-inprog',
    title: 'Run 409',
    status: 'running',
    boardColumn: 'ai-review',
    totalDurationSeconds: 2000,
    hasAnomaly: true,
    anomalySummary: '30m AI review',
    steps: [],
    verdicts: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    runId: 'run-411',
    issueNumber: 411,
    epicSlug: 'ep-backlog',
    title: 'Completed run only',
    status: 'completed',
    boardColumn: 'human-review',
    totalDurationSeconds: 500,
    hasAnomaly: false,
    steps: [],
    verdicts: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    runId: 'run-412',
    issueNumber: 412,
    epicSlug: 'ep-inprog-pr',
    title: 'Queued run',
    status: 'queued',
    boardColumn: 'queued',
    totalDurationSeconds: 10,
    hasAnomaly: false,
    steps: [],
    verdicts: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
]

function createRun(input: {
  readonly runId: string
  readonly issueNumber: number
  readonly boardColumn: ExecutionBoardColumn
}): ExecutionRunSummary {
  return {
    runId: input.runId,
    issueNumber: input.issueNumber,
    epicSlug: 'ep-inprog',
    title: input.runId,
    status: 'completed',
    boardColumn: input.boardColumn,
    totalDurationSeconds: 10,
    hasAnomaly: false,
    steps: [],
    verdicts: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  }
}

function createTicket(number: number, state: TicketState): TrackedTicket {
  return {
    number,
    title: `Ticket ${String(number)}`,
    state,
    url: `https://example.test/issues/${String(number)}`,
    labels: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  }
}

function createChangeRequest(number: number, state: ChangeRequestState): ChangeRequest {
  return {
    number,
    title: `Change request ${String(number)}`,
    state,
    isDraft: false,
    url: `https://example.test/pull/${String(number)}`,
    linkedTicketNumbers: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
  }
}

describe('AllEpicsBoardView', () => {
  it('places active epics into Planning, Backlog, or In Progress while excluding shipped epics', () => {
    const board = AllEpicsBoardView.fromSources({
      epics: SAMPLE_EPICS,
      runs: SAMPLE_RUNS,
      tickets: [
        {
          number: 409,
          title: 'T',
          state: 'closed',
          url: 'https://example.test/409',
          labels: [],
          updatedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
      changeRequests: [
        {
          number: 425,
          title: 'PR',
          state: 'merged',
          isDraft: false,
          url: 'https://example.test/pr/425',
          linkedTicketNumbers: [425],
          updatedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
    }).toSnapshot()

    expect(board.planning).toHaveLength(1)
    expect(board.backlog).toHaveLength(1)
    expect(board.inProgress).toHaveLength(2)
    expect(board.inProgress[0]?.anomalyLabel).toBe('30m AI review')
  })
})

describe('PlanningBoardView', () => {
  it('projects epics into five grouped columns in 5-grouped mode', () => {
    const grouped = PlanningBoardView.fromEpics(SAMPLE_EPICS, '5-grouped').toSnapshot()

    expect(grouped.columns).toHaveLength(5)
    expect(grouped.columns[1]?.cards).toHaveLength(1)
  })

  it('projects epics across every workflow stage in stage-by-stage mode', () => {
    const everyStage = PlanningBoardView.fromEpics(SAMPLE_EPICS, 'stage-by-stage').toSnapshot()

    expect(everyStage.columns).toHaveLength(PLANNING_STAGES.length)
    expect(everyStage.columns.at(-1)?.cards).toHaveLength(3)
  })
})

describe('ExecutionBoardView', () => {
  it('projects execution runs into four execution columns', () => {
    const execBoard = ExecutionBoardView.fromSources({
      runs: SAMPLE_RUNS,
      tickets: [],
      changeRequests: [],
    }).toSnapshot()

    expect(execBoard.columns).toHaveLength(4)
    expect(execBoard.columns[2]?.runs).toHaveLength(1)
  })

  it('excludes a run whose linked pull request is merged', () => {
    const board = ExecutionBoardView.fromSources({
      runs: [
        createRun({ runId: 'run-merged', issueNumber: 409, boardColumn: 'human-review' }),
        createRun({ runId: 'run-open', issueNumber: 407, boardColumn: 'human-review' }),
      ],
      tickets: [createTicket(409, 'open'), createTicket(407, 'open')],
      changeRequests: [
        { ...createChangeRequest(431, 'merged'), linkedTicketNumbers: [409] },
        { ...createChangeRequest(429, 'open'), linkedTicketNumbers: [407] },
      ],
    }).toSnapshot()

    expect(board.columns.flatMap((column) => column.runs).map((run) => run.runId)).toStrictEqual([
      'run-open',
    ])
  })

  it('retains a run whose linked issue stays open or unknown while excluding closed issues', () => {
    const board = ExecutionBoardView.fromSources({
      runs: [
        createRun({ runId: 'run-closed', issueNumber: 411, boardColumn: 'human-review' }),
        createRun({ runId: 'run-open', issueNumber: 412, boardColumn: 'human-review' }),
        createRun({ runId: 'run-unknown', issueNumber: 413, boardColumn: 'human-review' }),
      ],
      tickets: [createTicket(411, 'closed'), createTicket(412, 'open')],
      changeRequests: [],
    }).toSnapshot()

    expect(board.columns.flatMap((column) => column.runs).map((run) => run.runId)).toStrictEqual([
      'run-open',
      'run-unknown',
    ])
  })
})

describe('ShippedArchiveView', () => {
  it('projects shipped epics with merged ticket counts', () => {
    const archive = ShippedArchiveView.fromSources({
      epics: SAMPLE_EPICS,
      tickets: [
        {
          number: 380,
          title: 'Done',
          state: 'closed',
          url: 'https://example.test/380',
          labels: [],
          updatedAt: '2026-11-15T10:00:00.000Z',
        },
      ],
      changeRequests: [],
    }).toSnapshot()

    expect(archive.epics).toHaveLength(1)
    expect(archive.epics[0]?.mergedTicketCount).toBe(1)
  })
})
