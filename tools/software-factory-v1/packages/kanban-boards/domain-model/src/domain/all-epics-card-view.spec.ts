import {
  EXECUTION_RUN_STATUSES,
  type ExecutionRunStatus,
  type ExecutionRunSummary,
  type ExecutionStepName,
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
  conversations: [],
  reviewFindings: [],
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

function runAtStep(
  issueNumber: number,
  status: ExecutionRunStatus,
  step: ExecutionStepName,
): ExecutionRunSummary {
  return {
    ...RUN,
    issueNumber,
    status,
    steps: [
      { step: 'setup', label: 'Set up', durationSeconds: 4, status: 'completed' },
      { step, label: step, durationSeconds: 60, status: 'running' },
    ],
  }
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
        needsAttention: false,
        updatedAt: '2026-11-28T10:00:00.000Z',
      })
    })

    it('counts only running or suspended runs as active', () => {
      const card = createCard({
        runs: EXECUTION_RUN_STATUSES.map((status) => ({ ...RUN, status })),
      })

      expect(card.toSnapshot().activeRunCount).toBe(2)
    })

    it.each([
      { status: 'queued', needsAttention: false },
      { status: 'running', needsAttention: false },
      { status: 'suspended', needsAttention: true },
      { status: 'completed', needsAttention: false },
      { status: 'failed', needsAttention: false },
    ] as const)(
      'has needsAttention $needsAttention when its run is $status',
      ({ status, needsAttention }) => {
        const card = createCard({ runs: [{ ...RUN, status }] })

        expect(card.toSnapshot().needsAttention).toBe(needsAttention)
      },
    )

    it('counts no run of a ticket that is finished', () => {
      const card = createCard({
        runs: [{ ...RUN, status: 'suspended' }],
        changeRequests: [{ ...CHANGE_REQUEST, state: 'merged' }],
      })

      expect(card.toSnapshot()).toMatchObject({ activeRunCount: 0, needsAttention: false })
    })

    it('has the step of the run that needs a person before the step of a newer run', () => {
      const card = createCard({
        runs: [runAtStep(410, 'running', 'ai-review'), runAtStep(409, 'suspended', 'plan')],
      })

      expect(card.toSnapshot().currentStep).toBe('plan')
    })

    it('has the step of the newest run when no run needs a person', () => {
      const card = createCard({
        runs: [runAtStep(410, 'running', 'implement'), runAtStep(409, 'running', 'fix')],
      })

      expect(card.toSnapshot().currentStep).toBe('implement')
    })

    it('has the human review as its step when only an open change request is left', () => {
      const card = createCard({
        runs: [runAtStep(409, 'completed', 'human-review')],
        changeRequests: [CHANGE_REQUEST],
      })

      expect(card.toSnapshot().currentStep).toBe('human-review')
    })

    it.each([
      { situation: 'nobody started a ticket', runs: [] },
      { situation: 'its run has no step yet', runs: [RUN] },
    ])('has no step when $situation', ({ runs }) => {
      expect(createCard({ runs }).toSnapshot()).not.toHaveProperty('currentStep')
    })
  })
})
