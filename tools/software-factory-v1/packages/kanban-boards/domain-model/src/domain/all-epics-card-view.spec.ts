import {
  EXECUTION_RUN_STATUSES,
  type ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { AllEpicsCardView } from './all-epics-card-view'
import { FinishedTickets } from './finished-tickets'

const EPIC: EpicSummary = {
  slug: 'extraction-workflows',
  code: 'EP-13',
  title: 'Extraction workflows',
  summary: 'Rebuild an extracted graph.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 2,
  unreadAgentEditCount: 0,
  activeDocType: 'delivery',
  githubIssueNumbers: [409, 410],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

const RUN: ExecutionRunSummary = {
  runId: 'run-409',
  issueNumber: 409,
  epicSlug: 'extraction-workflows',
  status: 'running',
  boardColumn: 'ai-review',
  totalDurationSeconds: 2000,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

const CHANGE_REQUEST: ChangeRequest = {
  number: 431,
  title: 'Load a named workflow',
  state: 'open',
  isDraft: false,
  url: 'https://example.test/pull/431',
  linkedTicketNumbers: [409],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

function createCard(delivery: {
  readonly epic?: EpicSummary
  readonly runs?: readonly ExecutionRunSummary[]
  readonly changeRequests?: readonly ChangeRequest[]
}): AllEpicsCardView {
  const changeRequests = delivery.changeRequests ?? []
  return AllEpicsCardView.fromEpic(delivery.epic ?? EPIC, {
    runs: delivery.runs ?? [],
    changeRequests,
    finishedTickets: FinishedTickets.fromTracker([], changeRequests),
  })
}

describe('AllEpicsCardView', () => {
  describe('column', () => {
    it('is planning while the epic is in a planning stage', () => {
      const card = createCard({ epic: { ...EPIC, stage: 'prd' }, runs: [RUN] })

      expect(card.column()).toBe('planning')
    })

    it('is backlog when planning is complete before any work started', () => {
      expect(createCard({}).column()).toBe('backlog')
    })

    it.each([
      { status: 'queued', column: 'in-progress' },
      { status: 'running', column: 'in-progress' },
      { status: 'suspended', column: 'in-progress' },
      { status: 'completed', column: 'backlog' },
      { status: 'failed', column: 'backlog' },
    ] as const)('is $column when the only run is $status', ({ status, column }) => {
      expect(createCard({ runs: [{ ...RUN, status }] }).column()).toBe(column)
    })

    it.each([
      { state: 'open', column: 'in-progress' },
      { state: 'merged', column: 'in-progress' },
      { state: 'closed', column: 'backlog' },
    ] as const)('is $column when the only change request is $state', ({ state, column }) => {
      expect(createCard({ changeRequests: [{ ...CHANGE_REQUEST, state }] }).column()).toBe(column)
    })

    it('is backlog when only another epic has a run', () => {
      expect(createCard({ runs: [{ ...RUN, epicSlug: 'another-epic' }] }).column()).toBe('backlog')
    })

    it('is backlog when the open change request belongs to the ticket of another epic', () => {
      const card = createCard({
        changeRequests: [{ ...CHANGE_REQUEST, linkedTicketNumbers: [777] }],
      })

      expect(card.column()).toBe('backlog')
    })
  })

  describe('toSnapshot', () => {
    it('contains the merged tickets with the total tickets of the epic', () => {
      const card = createCard({ changeRequests: [{ ...CHANGE_REQUEST, state: 'merged' }] })

      expect(card.toSnapshot()).toStrictEqual({
        slug: 'extraction-workflows',
        code: 'EP-13',
        title: 'Extraction workflows',
        summary: 'Rebuild an extracted graph.',
        column: 'in-progress',
        stage: 'planning-complete',
        openThreadCount: 2,
        mergedTicketCount: 1,
        totalTicketCount: 2,
        activeRunCount: 0,
        waitingTicketCount: 0,
        updatedAt: '2026-11-28T10:00:00.000Z',
      })
    })

    it('counts only running or suspended runs as active', () => {
      const card = createCard({
        runs: EXECUTION_RUN_STATUSES.map((status) => ({ ...RUN, status })),
      })

      expect(card.toSnapshot().activeRunCount).toBe(2)
    })

    it('contains what the current stage needs from the person', () => {
      const card = createCard({
        epic: { ...EPIC, stage: 'prd', phase: { status: 'drafting' } },
      })

      expect(card.toSnapshot().request).toBe('review')
    })

    it.each([
      {
        tickets: 'a ticket whose agents stopped',
        runs: [{ ...RUN, status: 'suspended' as const }],
      },
      {
        tickets: 'a ticket whose pull request is ready',
        runs: [{ ...RUN, boardColumn: 'human-review' as const }],
      },
    ])('counts $tickets as waiting for the person', ({ runs }) => {
      expect(createCard({ runs }).toSnapshot().waitingTicketCount).toBe(1)
    })

    it('counts a ticket with an approved change request as waiting, once for each ticket', () => {
      const card = createCard({
        runs: [{ ...RUN, boardColumn: 'human-review' }],
        changeRequests: [
          { ...CHANGE_REQUEST, reviewDecision: 'approved', linkedTicketNumbers: [409, 410, 777] },
        ],
      })

      expect(card.toSnapshot().waitingTicketCount).toBe(2)
    })
  })
})
