import { describe, expect, it } from 'vitest'
import { AttentionFeedLoader } from '../data-access/inbox/attention-feed-loader'
import { GetInbox } from './get-inbox'

describe('GetInbox', () => {
  it('returns what waits for the person with the number of items', async () => {
    const query = new GetInbox(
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
        listExecutionRuns: async () => [
          {
            runId: 'issue-401-1',
            issueNumber: 401,
            status: 'completed',
            boardColumn: 'human-review',
            prNumber: 599,
            prUrl: 'https://github.com/NTCoding/living-architecture/pull/599',
            totalDurationSeconds: 60,
            conversations: [],
            reviewFindings: [],
            steps: [],
            verdicts: [],
            updatedAt: '2026-11-29T09:00:00.000Z',
          },
        ],
        listOpenThreads: async () => [],
        listUnreadAgentEdits: async () => [],
        listOpenChangeRequests: async () => [],
      }),
    )

    const { inbox } = await query.execute({})

    expect({ ...inbox, items: inbox.items.map((item) => item.id) }).toStrictEqual({
      unreadCount: 2,
      items: ['stage-approval:epic-a', 'cr-review:599'],
    })
  })
})
