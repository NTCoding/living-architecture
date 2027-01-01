import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import { describe, expect, it } from 'vitest'
import { ExecutionBoardView } from './execution-board-view'

const RUN: ExecutionRunSummary = {
  runId: 'run-409',
  issueNumber: 409,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 10,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

const TICKET: TrackedTicket = {
  number: 409,
  title: 'Load a named workflow',
  state: 'open',
  url: 'https://example.test/issues/409',
  labels: [],
  assignees: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('ExecutionBoardView', () => {
  it('places each run in its board column', () => {
    const { columns } = ExecutionBoardView.fromSources({
      runs: [
        RUN,
        { ...RUN, runId: 'run-410', issueNumber: 410, boardColumn: 'queued' },
        { ...RUN, runId: 'run-411', issueNumber: 411, boardColumn: 'human-review' },
        { ...RUN, runId: 'run-412', issueNumber: 412, boardColumn: 'ai-review' },
      ],
      tickets: [],
      changeRequests: [],
      ticketsToBuild: [],
    }).toSnapshot()

    expect(
      columns.map((column) => [column.label, ...column.runs.map((run) => run.runId)]),
    ).toStrictEqual([
      ['Not started', 'run-410'],
      ['Implementing', 'run-409'],
      ['AI review', 'run-412'],
      ['Your review', 'run-411'],
    ])
  })

  it('leaves out the run of a finished ticket', () => {
    const { columns } = ExecutionBoardView.fromSources({
      runs: [RUN, { ...RUN, runId: 'run-410', issueNumber: 410 }],
      tickets: [
        { ...TICKET, state: 'closed' },
        { ...TICKET, number: 410 },
      ],
      changeRequests: [],
      ticketsToBuild: [],
    }).toSnapshot()

    expect(columns.flatMap((column) => column.runs).map((run) => run.runId)).toStrictEqual([
      'run-410',
    ])
  })

  it('contains the reason why the tracker gave no answer', () => {
    const board = ExecutionBoardView.fromSources({
      runs: [],
      tickets: [],
      changeRequests: [],
      ticketsToBuild: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }).toSnapshot()

    expect(board.issueTrackerUnavailableReason).toBe('Issue tracker is unavailable: no network')
  })
})
