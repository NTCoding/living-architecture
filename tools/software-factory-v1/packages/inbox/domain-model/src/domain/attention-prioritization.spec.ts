import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ChangeRequest } from '@software-factory/issue-tracking-published-language'
import type {
  CommentThreadSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { DirectorInbox } from './attention-prioritization'

function createEpic(overrides: Partial<EpicSummary>): EpicSummary {
  return {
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
    ...overrides,
  }
}

function createRun(overrides: Partial<ExecutionRunSummary>): ExecutionRunSummary {
  return {
    runId: 'run-1',
    issueNumber: 401,
    epicSlug: 'epic-a',
    title: 'Implement core pipeline',
    status: 'running',
    boardColumn: 'implementing',
    totalDurationSeconds: 120,
    hasAnomaly: false,
    steps: [],
    verdicts: [],
    updatedAt: '2026-11-29T10:00:00.000Z',
    ...overrides,
  }
}

const ANCHOR = {
  quote: 'scope',
  prefix: '',
  suffix: '',
  headingPath: '## Scope',
} as const

describe('DirectorInbox', () => {
  it('orders attention signals by urgency from suspended runs down to open change requests', () => {
    const snapshot = DirectorInbox.fromSignals({
      epics: [
        createEpic({
          slug: 'epic-a',
          code: 'E-01',
          stage: 'prd',
        }),
        createEpic({
          slug: 'epic-b',
          code: 'E-02',
          stage: 'architecture',
          activeDocType: 'architecture',
          updatedAt: '2026-11-29T09:05:00.000Z',
        }),
        createEpic({ slug: 'epic-shipped', archiveState: 'shipped', stage: 'prd' }),
        createEpic({
          slug: 'epic-draft',
          stage: 'problem-definition',
          phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
        }),
      ],
      runs: [
        createRun({
          runId: 'run-411',
          issueNumber: 411,
          status: 'suspended',
          suspendedReason: 'Confirm migration key',
          updatedAt: '2026-11-29T10:15:00.000Z',
        }),
        createRun({
          runId: 'run-409',
          issueNumber: 409,
          status: 'running',
          hasAnomaly: true,
          anomalySummary: '30m in Review Fix 1',
          updatedAt: '2026-11-29T10:12:00.000Z',
        }),
      ],
      threads: [
        {
          id: 'T-01',
          epicSlug: 'epic-a',
          docType: 'prd',
          anchor: ANCHOR,
          anchorState: 'attached',
          status: 'open',
          messages: [
            {
              id: 'm-1',
              author: 'human',
              body: 'Clarify scope',
              createdAt: '2026-11-29T08:00:00.000Z',
            },
            {
              id: 'm-2',
              author: 'agent',
              body: 'Scoped to v1',
              createdAt: '2026-11-29T10:10:00.000Z',
            },
          ],
          createdAt: '2026-11-29T08:00:00.000Z',
          updatedAt: '2026-11-29T10:10:00.000Z',
        },
      ],
      agentEdits: [
        {
          id: 'E-01',
          epicSlug: 'epic-a',
          docType: 'prd',
          kind: 'applied',
          summary: 'Refined error handling section',
          createdAt: '2026-11-29T10:08:00.000Z',
          acknowledged: false,
        },
        {
          id: 'E-02',
          epicSlug: 'epic-a',
          docType: 'prd',
          kind: 'proposed',
          summary: 'Already read edit',
          createdAt: '2026-11-29T10:01:00.000Z',
          acknowledged: true,
        },
      ],
      changeRequests: [
        {
          number: 599,
          title: 'Add extractor pipeline',
          state: 'open',
          isDraft: false,
          url: 'https://github.com/NTCoding/living-architecture/pull/599',
          linkedTicketNumbers: [401],
          reviewDecision: 'approved',
          updatedAt: '2026-11-29T09:30:00.000Z',
        },
      ],
    }).toSnapshot()

    expect(snapshot.items.map((item) => item.id)).toStrictEqual([
      'run-suspended:run-411',
      'run-anomaly:run-409',
      'prd-reply:T-01',
      'agent-edit:E-01',
      'stage-approval:epic-b',
      'stage-approval:epic-a',
      'cr-review:599',
    ])
    expect(snapshot.unreadCount).toBe(6)
  })

  it('uses fallback descriptions on suspended or anomaly runs lacking explicit summaries', () => {
    const runs: readonly ExecutionRunSummary[] = [
      createRun({ runId: 'run-suspended-default', issueNumber: 500, status: 'suspended' }),
      createRun({ runId: 'run-anomaly-default', issueNumber: 501, hasAnomaly: true }),
    ]

    const snapshot = DirectorInbox.fromSignals({
      epics: [],
      runs,
      threads: [],
      agentEdits: [],
      changeRequests: [],
    }).toSnapshot()

    expect(snapshot.items.map((item) => item.id)).toStrictEqual([
      'run-suspended:run-suspended-default',
      'run-anomaly:run-anomaly-default',
    ])
    expect(snapshot.items[0]?.subtitle).toContain('Execution suspended awaiting director input')
    expect(snapshot.items[1]?.subtitle).toContain('Step duration exceeded anomaly budget')
  })

  it('excludes resolved threads from reply items', () => {
    const snapshot = DirectorInbox.fromSignals({
      epics: [],
      runs: [],
      threads: [
        {
          id: 'T-RESOLVED',
          epicSlug: 'epic-a',
          docType: 'prd',
          anchor: ANCHOR,
          anchorState: 'attached',
          status: 'resolved',
          messages: [
            { id: 'm-1', author: 'agent', body: 'Done', createdAt: '2026-11-29T10:00:00.000Z' },
          ],
          createdAt: '2026-11-29T10:00:00.000Z',
          updatedAt: '2026-11-29T10:00:00.000Z',
        },
      ],
      agentEdits: [],
      changeRequests: [],
    }).toSnapshot()

    expect(snapshot.items).toStrictEqual([])
  })

  it('excludes open threads whose newest message is from a human or that have zero messages', () => {
    const threads: readonly CommentThreadSnapshot[] = [
      {
        id: 'T-HUMAN',
        epicSlug: 'epic-a',
        docType: 'prd',
        anchor: ANCHOR,
        anchorState: 'attached',
        status: 'open',
        messages: [
          {
            id: 'm-1',
            author: 'human',
            body: 'Following up',
            createdAt: '2026-11-29T10:00:00.000Z',
          },
        ],
        createdAt: '2026-11-29T10:00:00.000Z',
        updatedAt: '2026-11-29T10:00:00.000Z',
      },
      {
        id: 'T-EMPTY',
        epicSlug: 'epic-a',
        docType: 'prd',
        anchor: ANCHOR,
        anchorState: 'attached',
        status: 'open',
        messages: [],
        createdAt: '2026-11-29T10:00:00.000Z',
        updatedAt: '2026-11-29T10:00:00.000Z',
      },
    ]

    const snapshot = DirectorInbox.fromSignals({
      epics: [],
      runs: [],
      threads,
      agentEdits: [],
      changeRequests: [],
    }).toSnapshot()

    expect(snapshot.items).toStrictEqual([])
  })

  it('excludes draft or orphan change requests when planning-complete epic issues differ', () => {
    const changeRequests: readonly ChangeRequest[] = [
      {
        number: 601,
        title: 'Draft CR',
        state: 'open',
        isDraft: true,
        url: 'https://github.com/NTCoding/living-architecture/pull/601',
        linkedTicketNumbers: [401],
        reviewDecision: 'approved',
        updatedAt: '2026-11-29T09:30:00.000Z',
      },
      {
        number: 602,
        title: 'Orphan CR',
        state: 'open',
        isDraft: false,
        url: 'https://github.com/NTCoding/living-architecture/pull/602',
        linkedTicketNumbers: [9999],
        reviewDecision: 'approved',
        updatedAt: '2026-11-29T09:30:00.000Z',
      },
    ]

    const snapshot = DirectorInbox.fromSignals({
      epics: [
        createEpic({ stage: 'planning-complete', phase: undefined, githubIssueNumbers: [401] }),
      ],
      runs: [],
      threads: [],
      agentEdits: [],
      changeRequests,
    }).toSnapshot()

    expect(snapshot.items).toStrictEqual([])
  })

  it('names a run by its id when the run has no title', () => {
    const snapshot = DirectorInbox.fromSignals({
      epics: [],
      runs: [
        createRun({
          runId: 'issue-501-35',
          issueNumber: 501,
          epicSlug: undefined,
          title: undefined,
          status: 'suspended',
        }),
      ],
      threads: [],
      agentEdits: [],
      changeRequests: [],
    }).toSnapshot()

    expect(snapshot.items[0]?.subtitle).toBe(
      'Run issue-501-35 · Execution suspended awaiting director input',
    )
    expect(snapshot.items[0]?.epicSlug).toBeUndefined()
  })

  it('orders equal-urgency equal-timestamp items deterministically by id', () => {
    const snapshot = DirectorInbox.fromSignals({
      epics: [
        createEpic({
          slug: 'zeta',
          code: 'E-02',
          stage: 'prd',
          updatedAt: '2026-11-29T10:00:00.000Z',
        }),
        createEpic({
          slug: 'alpha',
          code: 'E-01',
          stage: 'prd',
          updatedAt: '2026-11-29T10:00:00.000Z',
        }),
      ],
      runs: [],
      threads: [],
      agentEdits: [],
      changeRequests: [],
    }).toSnapshot()

    expect(snapshot.items.map((item) => item.id)).toStrictEqual([
      'stage-approval:alpha',
      'stage-approval:zeta',
    ])
  })
})
