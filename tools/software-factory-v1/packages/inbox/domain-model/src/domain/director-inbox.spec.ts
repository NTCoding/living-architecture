import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { DirectorInbox } from './director-inbox'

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

const RUN: ExecutionRunSummary = {
  runId: 'run-411',
  issueNumber: 411,
  epicSlug: 'epic-a',
  status: 'suspended',
  boardColumn: 'implementing',
  totalDurationSeconds: 120,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T08:00:00.000Z',
}

const SIGNALS: Parameters<typeof DirectorInbox.fromSignals>[0] = {
  epics: [EPIC],
  runs: [RUN, { ...RUN, runId: 'run-409', status: 'running', hasAnomaly: true }],
  threads: [
    {
      id: 'T-01',
      epicSlug: 'epic-a',
      docType: 'prd',
      anchor: { quote: 'scope', prefix: '', suffix: '', headingPath: '## Scope' },
      anchorState: 'attached',
      status: 'open',
      messages: [
        { id: 'm-1', author: 'agent', body: 'Scoped', createdAt: '2026-11-29T10:10:00.000Z' },
      ],
      createdAt: '2026-11-29T10:10:00.000Z',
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
      updatedAt: '2026-11-29T11:00:00.000Z',
    },
  ],
}

const NO_SIGNALS = { epics: [], runs: [], threads: [], agentEdits: [], changeRequests: [] } as const

function itemIdsOf(inbox: DirectorInbox): readonly string[] {
  return inbox.toSnapshot().items.map((item) => item.id)
}

describe('DirectorInbox', () => {
  it('orders the most urgent item first', () => {
    expect(itemIdsOf(DirectorInbox.fromSignals(SIGNALS))).toStrictEqual([
      'execution-suspended:run-411',
      'cr-review:599',
      'stage-approval:epic-a',
      'prd-reply:T-01',
      'agent-edit:E-01',
      'run-anomaly:run-409',
    ])
  })

  it('has one item for a pull request that a run and GitHub both know', () => {
    const inbox = DirectorInbox.fromSignals({
      ...SIGNALS,
      threads: [],
      agentEdits: [],
      runs: [
        {
          ...RUN,
          status: 'completed',
          boardColumn: 'human-review',
          prNumber: 599,
          prUrl: 'https://github.com/NTCoding/living-architecture/pull/599',
        },
      ],
    })

    expect(inbox.toSnapshot().items.map((item) => item.title)).toStrictEqual([
      'The PRD is ready for your review',
      'Ticket #411',
    ])
  })

  it('orders the newest of 2 equally urgent items first', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      epics: [EPIC, { ...EPIC, slug: 'epic-b', updatedAt: '2026-11-29T09:05:00.000Z' }],
    })

    expect(itemIdsOf(inbox)).toStrictEqual(['stage-approval:epic-b', 'stage-approval:epic-a'])
  })

  it('orders 2 equally urgent items of the same time by id', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      epics: [
        { ...EPIC, slug: 'zeta' },
        { ...EPIC, slug: 'alpha' },
      ],
    })

    expect(itemIdsOf(inbox)).toStrictEqual(['stage-approval:alpha', 'stage-approval:zeta'])
  })

  it('tells the title of the epic that an item belongs to', () => {
    const items = DirectorInbox.fromSignals(SIGNALS).toSnapshot().items

    expect(new Set(items.map((item) => item.epicTitle))).toStrictEqual(new Set(['Epic A']))
  })

  it('has no title of an epic for an item without an epic', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      runs: [{ ...RUN, epicSlug: undefined }],
    })

    expect(inbox.toSnapshot().items[0]?.epicTitle).toBeUndefined()
  })

  it('counts only the unread items', () => {
    expect(DirectorInbox.fromSignals(SIGNALS).toSnapshot().unreadCount).toBe(5)
  })

  it('has no items when no signal needs attention', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      epics: [{ ...EPIC, archiveState: 'shipped' }],
    })

    expect(inbox.toSnapshot()).toStrictEqual({ unreadCount: 0, items: [] })
  })

  it('leaves out a read item when the read items are removed', () => {
    expect(itemIdsOf(DirectorInbox.fromSignals(SIGNALS).withoutReadItems())).not.toContain(
      'cr-review:599',
    )
  })

  it('keeps the reason why the tracker gave no answer when the read items are removed', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }).withoutReadItems()

    expect(inbox.toSnapshot().issueTrackerUnavailableReason).toBe(
      'Issue tracker is unavailable: no network',
    )
  })
})
