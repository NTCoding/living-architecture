import { describe, expect, it } from 'vitest'
import { SnapshotAttentionFeedAdapter } from '../adapters/snapshot/snapshot-attention-feed-adapter'
import { GetInbox } from './get-inbox'

describe('inbox-use-cases', () => {
  it('loads prioritized attention feed and respects includeRead filtering', async () => {
    const adapter = new SnapshotAttentionFeedAdapter({
      listEpicSummaries: () =>
        Promise.resolve([
          {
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
            updatedAt: '2026-11-29T10:00:00.000Z',
          },
        ]),
      listExecutionRuns: () => Promise.resolve([]),
      listOpenThreads: () => Promise.resolve([]),
      listUnreadAgentEdits: () => Promise.resolve([]),
      listOpenChangeRequests: (ticketNumbers) => {
        expect(ticketNumbers).toStrictEqual([401])
        return Promise.resolve([
          {
            number: 599,
            title: 'PR #599',
            state: 'open',
            isDraft: false,
            url: 'https://github.com/NTCoding/living-architecture/pull/599',
            linkedTicketNumbers: [401],
            reviewDecision: 'approved',
            updatedAt: '2026-11-29T09:00:00.000Z',
          },
        ])
      },
    })

    const query = new GetInbox(adapter)
    const fullResult = await query.execute({})
    const unreadOnly = await query.execute({ includeRead: false })

    expect(fullResult.inbox.unreadCount).toBe(1)
    expect(fullResult.inbox.items).toHaveLength(2)
    expect(unreadOnly.inbox.items.map((item) => item.id)).toStrictEqual(['stage-approval:epic-a'])
  })

  it('leaves the tracker alone for an inbox whose epics link no issues', async () => {
    const askedForNumbers: (readonly number[])[] = []
    const query = new GetInbox(
      new SnapshotAttentionFeedAdapter({
        listEpicSummaries: () =>
          Promise.resolve([
            {
              slug: 'epic-b',
              code: 'E-02',
              title: 'Epic B',
              summary: 'Summary',
              stage: 'prd',
              phase: { status: 'drafting' },
              archiveState: 'active',
              openThreadCount: 0,
              unreadAgentEditCount: 0,
              activeDocType: 'prd',
              githubIssueNumbers: [],
              updatedAt: '2026-11-29T10:00:00.000Z',
            },
          ]),
        listExecutionRuns: () => Promise.resolve([]),
        listOpenThreads: () => Promise.resolve([]),
        listUnreadAgentEdits: () => Promise.resolve([]),
        listOpenChangeRequests: (ticketNumbers) => {
          askedForNumbers.push(ticketNumbers)
          return Promise.resolve([])
        },
      }),
    )

    const result = await query.execute({})

    expect(result.inbox.items.map((item) => item.id)).toStrictEqual(['stage-approval:epic-b'])
    expect(askedForNumbers).toStrictEqual([])
  })
})
