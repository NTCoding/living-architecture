import { describe, expect, it } from 'vitest'
import { AttentionFeedLoader } from '../data-access/inbox/attention-feed-loader'
import { GetInbox } from './get-inbox'

function createQuery(): GetInbox {
  return new GetInbox(
    new AttentionFeedLoader({
      listEpicSummaries: async () => [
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
      ],
      listExecutionRuns: async () => [],
      listOpenThreads: async () => [],
      listUnreadAgentEdits: async () => [],
      listOpenChangeRequests: async () => [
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
      ],
    }),
  )
}

describe('GetInbox', () => {
  it.each([{}, { includeRead: true }])(
    'returns the read items next to the unread items for the input %o',
    async (input) => {
      const { inbox } = await createQuery().execute(input)

      expect(inbox.items.map((item) => item.id)).toStrictEqual([
        'stage-approval:epic-a',
        'cr-review:599',
      ])
    },
  )

  it('returns only the unread items when the read items are not requested', async () => {
    const { inbox } = await createQuery().execute({ includeRead: false })

    expect(inbox.items.map((item) => item.id)).toStrictEqual(['stage-approval:epic-a'])
  })
})
