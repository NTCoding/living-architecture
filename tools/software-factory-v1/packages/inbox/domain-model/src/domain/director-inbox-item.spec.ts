import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { DirectorInboxItem } from './director-inbox-item'

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-35',
  issueNumber: 501,
  epicSlug: 'epic-a',
  title: 'Implement core pipeline',
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 120,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T10:00:00.000Z',
}

const THREAD: CommentThreadSnapshot = {
  id: 'T-01',
  epicSlug: 'epic-a',
  docType: 'prd',
  anchor: { quote: 'scope', prefix: '', suffix: '', headingPath: '## Scope' },
  anchorState: 'attached',
  status: 'open',
  messages: [
    { id: 'm-1', author: 'human', body: 'Clarify', createdAt: '2026-11-29T08:00:00.000Z' },
    { id: 'm-2', author: 'agent', body: 'Scoped to v1', createdAt: '2026-11-29T10:10:00.000Z' },
  ],
  createdAt: '2026-11-29T08:00:00.000Z',
  updatedAt: '2026-11-29T10:10:00.000Z',
}

const EDIT: AgentEditNoticeSnapshot = {
  id: 'E-01',
  epicSlug: 'epic-a',
  docType: 'prd',
  kind: 'applied',
  summary: 'Refined error handling section',
  createdAt: '2026-11-29T10:08:00.000Z',
  acknowledged: false,
}

const EPIC: EpicSummary = {
  slug: 'epic-a',
  code: 'E-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd',
  phase: { status: 'drafting' },
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [401],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const CHANGE_REQUEST: ChangeRequest = {
  number: 599,
  title: 'Add extractor pipeline',
  state: 'open',
  isDraft: false,
  url: 'https://github.com/NTCoding/living-architecture/pull/599',
  linkedTicketNumbers: [401],
  reviewDecision: 'approved',
  updatedAt: '2026-11-29T09:30:00.000Z',
}

describe('DirectorInboxItem', () => {
  describe('fromSuspendedRun', () => {
    const SUSPENDED: ExecutionRunSummary = {
      ...RUN,
      status: 'suspended',
      waitsFor: {
        kind: 'question',
        text: 'Confirm the migration key?\n\nIt is used twice.',
        replies: ['answer'],
        number: 501,
        runId: 'issue-501',
      },
    }

    it('contains the first line of the question that the run waits for', () => {
      const item = DirectorInboxItem.fromSuspendedRun(SUSPENDED)

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'execution-suspended:issue-501-35',
        kind: 'execution-suspended',
        urgencyRank: 1,
        title: '#501 Implement core pipeline',
        subtitle: 'The agents ask: Confirm the migration key?',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        unread: true,
        runId: 'issue-501-35',
        issueNumber: 501,
      })
    })

    it.each([
      { kind: 'stopped', subtitle: 'The factory stopped: No access.' },
      {
        kind: 'plan',
        subtitle: 'Approve the plan, so that the factory can implement the ticket.',
      },
      { kind: 'responses', subtitle: 'Approve the responses to the review of the pull request.' },
    ] as const)('says what the person can do about a wait of kind $kind', ({ kind, subtitle }) => {
      const item = DirectorInboxItem.fromSuspendedRun({
        ...SUSPENDED,
        waitsFor: {
          kind,
          text: 'No access.',
          replies: ['change'],
          number: 501,
          runId: 'issue-501',
        },
      })

      expect(item?.toSnapshot().subtitle).toBe(subtitle)
    })

    it('asks for a new start when the run has neither a title nor a wait', () => {
      const item = DirectorInboxItem.fromSuspendedRun({
        ...SUSPENDED,
        title: undefined,
        waitsFor: undefined,
      })

      expect(item?.toSnapshot()).toMatchObject({
        title: 'Ticket #501',
        subtitle: 'An older version of the factory started this ticket. Start it again.',
      })
    })

    it.each([
      { situation: 'is not suspended', run: RUN },
      { situation: 'has a closed issue', run: { ...SUSPENDED, issueClosed: true } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromSuspendedRun(run)).toBeUndefined()
    })
  })

  describe('fromFailedRun', () => {
    const FAILED: ExecutionRunSummary = {
      ...RUN,
      status: 'failed',
      failureReason: 'The push was rejected.',
    }

    it('contains the reason of the failure', () => {
      expect(DirectorInboxItem.fromFailedRun(FAILED)?.toSnapshot()).toMatchObject({
        id: 'execution-failed:issue-501-35',
        kind: 'execution-failed',
        title: '#501 Implement core pipeline',
        subtitle: 'The push was rejected.',
      })
    })

    it('admits that no reason is known', () => {
      const item = DirectorInboxItem.fromFailedRun({ ...FAILED, failureReason: undefined })

      expect(item?.toSnapshot().subtitle).toBe('The factory recorded no reason.')
    })

    it.each([
      { situation: 'has not failed', run: RUN },
      { situation: 'has a closed issue', run: { ...FAILED, issueClosed: true } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromFailedRun(run)).toBeUndefined()
    })
  })

  describe('fromAnomalousRun', () => {
    const SLOW: ExecutionRunSummary = { ...RUN, hasAnomaly: true }

    it('contains the summary of the anomaly', () => {
      const item = DirectorInboxItem.fromAnomalousRun({
        ...SLOW,
        anomalySummary: '30m in Review Fix 1',
      })

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'run-anomaly:issue-501-35',
        kind: 'execution-anomaly',
        urgencyRank: 4,
        title: '#501 Implement core pipeline',
        subtitle: '30m in Review Fix 1',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        unread: true,
        runId: 'issue-501-35',
        issueNumber: 501,
        anomalySummary: '30m in Review Fix 1',
      })
    })

    it('names the slow step when the run has no summary', () => {
      const item = DirectorInboxItem.fromAnomalousRun({
        ...SLOW,
        steps: [
          {
            step: 'ai-review',
            label: 'AI review',
            durationSeconds: 1646,
            isAnomaly: true,
            status: 'anomaly',
          },
        ],
      })

      expect(item?.toSnapshot().subtitle).toBe('The step “AI review” took 27 minutes.')
    })

    it('has a default summary when no slow step is known', () => {
      const item = DirectorInboxItem.fromAnomalousRun(SLOW)

      expect(item?.toSnapshot().subtitle).toBe('One step took longer than it should.')
    })

    it.each([
      { situation: 'has no anomaly', run: RUN },
      { situation: 'is completed', run: { ...SLOW, status: 'completed' as const } },
      {
        situation: 'already waits for the person',
        run: { ...SLOW, boardColumn: 'human-review' as const },
      },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromAnomalousRun(run)).toBeUndefined()
    })
  })

  describe('fromAgentReply', () => {
    it('contains the newest message of the thread', () => {
      expect(DirectorInboxItem.fromAgentReply(THREAD)?.toSnapshot()).toStrictEqual({
        id: 'prd-reply:T-01',
        kind: 'prd-agent-reply',
        urgencyRank: 3,
        title: 'The agent replied to your comment on the PRD',
        subtitle: 'Scoped to v1',
        deepLink: {
          screen: 'planning-workspace',
          epicSlug: 'epic-a',
          docType: 'prd',
          threadId: 'T-01',
        },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:10:00.000Z',
        unread: true,
        docType: 'prd',
        threadId: 'T-01',
      })
    })

    it('needs no attention when the thread is resolved', () => {
      expect(DirectorInboxItem.fromAgentReply({ ...THREAD, status: 'resolved' })).toBeUndefined()
    })

    it('needs no attention when a person wrote the newest message', () => {
      const messages = THREAD.messages.slice(0, 1)

      expect(DirectorInboxItem.fromAgentReply({ ...THREAD, messages })).toBeUndefined()
    })

    it('needs no attention when the thread has no messages', () => {
      expect(DirectorInboxItem.fromAgentReply({ ...THREAD, messages: [] })).toBeUndefined()
    })
  })

  describe('fromAgentEdit', () => {
    it('contains the summary of the edit', () => {
      expect(DirectorInboxItem.fromAgentEdit(EDIT)?.toSnapshot()).toStrictEqual({
        id: 'agent-edit:E-01',
        kind: 'prd-agent-reply',
        urgencyRank: 3,
        title: 'The agent changed the PRD',
        subtitle: 'Refined error handling section',
        deepLink: { screen: 'planning-workspace', epicSlug: 'epic-a', docType: 'prd' },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:08:00.000Z',
        unread: true,
        docType: 'prd',
        editNoticeId: 'E-01',
      })
    })

    it('needs no attention when the edit is acknowledged', () => {
      expect(DirectorInboxItem.fromAgentEdit({ ...EDIT, acknowledged: true })).toBeUndefined()
    })
  })

  describe('fromEpicThatWaits', () => {
    it('contains the document that is ready for a review', () => {
      expect(DirectorInboxItem.fromEpicThatWaits(EPIC)?.toSnapshot()).toStrictEqual({
        id: 'stage-approval:epic-a',
        kind: 'stage-approval-ready',
        urgencyRank: 2,
        title: 'The PRD is ready for your review',
        subtitle: 'Approve it, or comment on what has to change.',
        deepLink: { screen: 'planning-workspace', epicSlug: 'epic-a' },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T09:00:00.000Z',
        unread: true,
        stage: 'prd',
      })
    })

    it('contains the tickets when the stage has no document', () => {
      const item = DirectorInboxItem.fromEpicThatWaits({
        ...EPIC,
        stage: 'task-creation',
        activeDocType: 'delivery',
      })

      expect(item?.toSnapshot().title).toBe('The tickets are ready for your review')
    })

    it('contains the questions that the agent waits for', () => {
      const item = DirectorInboxItem.fromEpicThatWaits({
        ...EPIC,
        phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
      })

      expect(item?.toSnapshot()).toMatchObject({
        id: 'stage-questions:epic-a',
        kind: 'stage-questions-ready',
        urgencyRank: 2,
        title: 'The agent has questions about the PRD',
        subtitle: 'Answer them, and the agent writes the draft.',
      })
    })

    it.each([
      { situation: 'the epic is shipped', change: { archiveState: 'shipped' } },
      {
        situation: 'the agent writes the first draft',
        change: {
          phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
        },
      },
      {
        situation: 'planning is complete',
        change: { stage: 'planning-complete', phase: undefined },
      },
    ] as const)('needs no attention when $situation', ({ change }) => {
      expect(DirectorInboxItem.fromEpicThatWaits({ ...EPIC, ...change })).toBeUndefined()
    })
  })

  describe('fromRunReadyForReview', () => {
    const READY: ExecutionRunSummary = {
      ...RUN,
      status: 'completed',
      boardColumn: 'human-review',
      prNumber: 608,
      prUrl: 'https://github.com/NTCoding/living-architecture/pull/608',
    }

    it('contains the pull request of the ticket', () => {
      expect(DirectorInboxItem.fromRunReadyForReview(READY)?.toSnapshot()).toStrictEqual({
        id: 'cr-review:608',
        kind: 'change-request-ready-for-review',
        urgencyRank: 2,
        title: '#501 Implement core pipeline',
        subtitle: 'Pull request #608 is ready for your review.',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        unread: false,
        prNumber: 608,
        prUrl: 'https://github.com/NTCoding/living-architecture/pull/608',
      })
    })

    it.each([
      { situation: 'has no pull request', run: { ...READY, prNumber: undefined } },
      { situation: 'has no link to its pull request', run: { ...READY, prUrl: undefined } },
      { situation: 'has a closed issue', run: { ...READY, issueClosed: true } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromRunReadyForReview(run)).toBeUndefined()
    })
  })

  describe('fromApprovedChangeRequest', () => {
    it('contains the epic of the ticket that the change request is linked to', () => {
      const item = DirectorInboxItem.fromApprovedChangeRequest(CHANGE_REQUEST, [EPIC])

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'cr-review:599',
        kind: 'change-request-ready-for-review',
        urgencyRank: 2,
        title: 'Add extractor pipeline',
        subtitle: 'Pull request #599 is ready for your review.',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 401 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T09:30:00.000Z',
        unread: false,
        prNumber: 599,
        prUrl: 'https://github.com/NTCoding/living-architecture/pull/599',
      })
    })

    it.each([
      { situation: 'merged', changeRequest: { ...CHANGE_REQUEST, state: 'merged' as const } },
      { situation: 'a draft', changeRequest: { ...CHANGE_REQUEST, isDraft: true } },
      {
        situation: 'not reviewed',
        changeRequest: { ...CHANGE_REQUEST, reviewDecision: undefined },
      },
      {
        situation: 'linked to no epic',
        changeRequest: { ...CHANGE_REQUEST, linkedTicketNumbers: [9999] },
      },
    ])('needs no attention when the change request is $situation', ({ changeRequest }) => {
      expect(DirectorInboxItem.fromApprovedChangeRequest(changeRequest, [EPIC])).toBeUndefined()
    })
  })
})
