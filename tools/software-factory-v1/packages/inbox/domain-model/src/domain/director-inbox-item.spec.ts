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
        title: '#501 has a question for you',
        subtitle: 'Implement core pipeline · Confirm the migration key?',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        unread: true,
        runId: 'issue-501-35',
        issueNumber: 501,
      })
    })

    it.each([
      {
        kind: 'stopped',
        title: '#501 stopped and needs you',
        subtitle: 'Implement core pipeline · No access.',
      },
      { kind: 'plan', title: '#501 has a plan for you', subtitle: 'Implement core pipeline' },
      {
        kind: 'responses',
        title: '#501 has responses to its review for you',
        subtitle: 'Implement core pipeline',
      },
    ] as const)('has the title "$title" for a wait of kind $kind', ({ kind, title, subtitle }) => {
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

      expect(item?.toSnapshot()).toMatchObject({ title, subtitle })
    })

    it('shows only the run id when the run has neither a title nor a wait', () => {
      const item = DirectorInboxItem.fromSuspendedRun({
        ...SUSPENDED,
        title: undefined,
        waitsFor: undefined,
      })

      expect(item?.toSnapshot()).toMatchObject({
        title: '#501 suspended',
        subtitle: 'Run issue-501-35',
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
        title: '#501 failed',
        subtitle: 'Implement core pipeline · The push was rejected.',
      })
    })

    it.each([
      { situation: 'has not failed', run: RUN },
      { situation: 'has a closed issue', run: { ...FAILED, issueClosed: true } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromFailedRun(run)).toBeUndefined()
    })
  })

  describe('fromAnomalousRun', () => {
    it('contains the summary of the anomaly', () => {
      const item = DirectorInboxItem.fromAnomalousRun({
        ...RUN,
        hasAnomaly: true,
        anomalySummary: '30m in Review Fix 1',
      })

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'run-anomaly:issue-501-35',
        kind: 'execution-anomaly',
        urgencyRank: 2,
        title: '#501 duration anomaly',
        subtitle: 'Implement core pipeline · 30m in Review Fix 1',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        unread: true,
        runId: 'issue-501-35',
        issueNumber: 501,
        anomalySummary: '30m in Review Fix 1',
      })
    })

    it('shows the run id with a default summary when the run has neither a title nor a summary', () => {
      const item = DirectorInboxItem.fromAnomalousRun({
        ...RUN,
        title: undefined,
        hasAnomaly: true,
      })

      expect(item?.toSnapshot().subtitle).toBe(
        'Run issue-501-35 · Step duration exceeded anomaly budget',
      )
    })

    it('needs no attention when the run has no anomaly', () => {
      expect(DirectorInboxItem.fromAnomalousRun(RUN)).toBeUndefined()
    })
  })

  describe('fromAgentReply', () => {
    it('contains the newest message of the thread', () => {
      expect(DirectorInboxItem.fromAgentReply(THREAD)?.toSnapshot()).toStrictEqual({
        id: 'prd-reply:T-01',
        kind: 'prd-agent-reply',
        urgencyRank: 2,
        title: 'Agent replied on T-01 (prd)',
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
        urgencyRank: 2,
        title: 'Unread agent edit on prd',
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

  describe('fromEpicAwaitingSignOff', () => {
    it('contains the document that awaits the sign-off', () => {
      expect(DirectorInboxItem.fromEpicAwaitingSignOff(EPIC)?.toSnapshot()).toStrictEqual({
        id: 'stage-approval:epic-a',
        kind: 'stage-approval-ready',
        urgencyRank: 3,
        title: 'E-01 awaiting PRD sign-off',
        subtitle: 'Epic A',
        deepLink: { screen: 'planning-workspace', epicSlug: 'epic-a', docType: 'prd' },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T09:00:00.000Z',
        unread: true,
        stage: 'prd',
      })
    })

    it('needs no attention when the epic is shipped', () => {
      expect(
        DirectorInboxItem.fromEpicAwaitingSignOff({ ...EPIC, archiveState: 'shipped' }),
      ).toBeUndefined()
    })

    it('needs no attention while the agent prepares the first draft', () => {
      expect(
        DirectorInboxItem.fromEpicAwaitingSignOff({
          ...EPIC,
          phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
        }),
      ).toBeUndefined()
    })

    it('needs no attention when planning is complete', () => {
      expect(
        DirectorInboxItem.fromEpicAwaitingSignOff({
          ...EPIC,
          stage: 'planning-complete',
          phase: undefined,
        }),
      ).toBeUndefined()
    })
  })

  describe('fromApprovedChangeRequest', () => {
    it('contains the epic of the ticket that the change request is linked to', () => {
      const item = DirectorInboxItem.fromApprovedChangeRequest(CHANGE_REQUEST, [EPIC])

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'cr-review:599',
        kind: 'change-request-ready-for-review',
        urgencyRank: 4,
        title: 'PR #599 ready for review',
        subtitle: 'Add extractor pipeline',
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
