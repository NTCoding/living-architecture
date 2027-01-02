import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { AllEpicsBoardView } from './all-epics-board-view'

const EPIC: EpicSummary = {
  slug: 'backlog-epic',
  code: 'EP-13',
  title: 'Extraction workflows',
  summary: 'Rebuild an extracted graph.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'delivery',
  githubIssueNumbers: [409],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

const RUN: ExecutionRunSummary = {
  runId: 'run-411',
  issueNumber: 411,
  epicSlug: 'in-progress-epic',
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 2000,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('AllEpicsBoardView', () => {
  it('places each epic in the column of its card', () => {
    const board = AllEpicsBoardView.fromSources({
      epics: [
        { ...EPIC, slug: 'planning-epic', stage: 'prd' },
        EPIC,
        { ...EPIC, slug: 'in-progress-epic', githubIssueNumbers: [411] },
      ],
      runs: [RUN],
      tickets: [],
      changeRequests: [],
    }).toSnapshot()

    expect(board.planning.map((card) => card.slug)).toStrictEqual(['planning-epic'])
    expect(board.backlog.map((card) => card.slug)).toStrictEqual(['backlog-epic'])
    expect(board.inProgress.map((card) => card.slug)).toStrictEqual(['in-progress-epic'])
  })

  it('leaves out a shipped epic', () => {
    const board = AllEpicsBoardView.fromSources({
      epics: [{ ...EPIC, archiveState: 'shipped' }],
      runs: [],
      tickets: [],
      changeRequests: [],
    }).toSnapshot()

    expect(board).toStrictEqual({ planning: [], backlog: [], inProgress: [] })
  })

  it('counts a closed ticket of an epic as merged', () => {
    const board = AllEpicsBoardView.fromSources({
      epics: [EPIC],
      runs: [],
      tickets: [
        {
          number: 409,
          title: 'Load a named workflow',
          state: 'closed',
          url: 'https://example.test/issues/409',
          labels: [],
          assignees: [],
          updatedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
      changeRequests: [],
    }).toSnapshot()

    expect(board.backlog.map((card) => card.mergedTicketCount)).toStrictEqual([1])
  })

  it('contains the reason why there is no connection to the tracker', () => {
    const board = AllEpicsBoardView.fromSources({
      epics: [],
      runs: [],
      tickets: [],
      changeRequests: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }).toSnapshot()

    expect(board.issueTrackerUnavailableReason).toBe('Issue tracker is unavailable: no network')
  })
})
