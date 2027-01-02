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

const SUSPENDED_RUN: ExecutionRunSummary = {
  runId: 'run-411',
  issueNumber: 411,
  epicSlug: 'epic-a',
  status: 'suspended',
  boardColumn: 'implementing',
  totalDurationSeconds: 120,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T08:00:00.000Z',
}

const FINISHED_RUN: ExecutionRunSummary = {
  ...SUSPENDED_RUN,
  runId: 'run-407',
  issueNumber: 407,
  status: 'completed',
  boardColumn: 'human-review',
  prNumber: 429,
  prUrl: 'https://github.com/NTCoding/living-architecture/pull/429',
}

const SIGNALS: Parameters<typeof DirectorInbox.fromSignals>[0] = {
  epics: [EPIC],
  runs: [FINISHED_RUN, SUSPENDED_RUN, { ...SUSPENDED_RUN, runId: 'run-409', status: 'failed' }],
  threads: [],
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
  changeRequests: [],
}

const NO_SIGNALS = { epics: [], runs: [], threads: [], agentEdits: [], changeRequests: [] } as const

function itemIdsOf(inbox: DirectorInbox): readonly string[] {
  return inbox.toSnapshot().items.map((item) => item.id)
}

describe('DirectorInbox', () => {
  it('orders the most urgent item first', () => {
    expect(itemIdsOf(DirectorInbox.fromSignals(SIGNALS))).toStrictEqual([
      'execution-failed:run-409',
      'execution-suspended:run-411',
      'agent-work:epic-a',
      'stage-approval:epic-a',
      'cr-review:429',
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

  it('counts exactly the items that it contains', () => {
    const { unreadCount, items } = DirectorInbox.fromSignals(SIGNALS).toSnapshot()

    expect([unreadCount, items.length]).toStrictEqual([5, 5])
  })

  it('contains a pull request that 2 runs worked on once', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      runs: [FINISHED_RUN, { ...FINISHED_RUN, runId: 'pull-request-429-1' }],
    })

    expect(itemIdsOf(inbox)).toStrictEqual(['cr-review:429'])
  })

  it('leaves out a pull request while a newer run works on it', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      runs: [
        FINISHED_RUN,
        {
          ...FINISHED_RUN,
          runId: 'pull-request-429-1',
          status: 'running',
          updatedAt: '2026-11-29T08:30:00.000Z',
        },
      ],
    })

    expect(itemIdsOf(inbox)).toStrictEqual([])
  })

  it('has no items when no signal needs attention', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      epics: [{ ...EPIC, archiveState: 'shipped' }],
    })

    expect(inbox.toSnapshot()).toStrictEqual({ unreadCount: 0, items: [] })
  })

  it('contains the reason why there is no connection to the tracker', () => {
    const inbox = DirectorInbox.fromSignals({
      ...NO_SIGNALS,
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })

    expect(inbox.toSnapshot().issueTrackerUnavailableReason).toBe(
      'Issue tracker is unavailable: no network',
    )
  })
})
