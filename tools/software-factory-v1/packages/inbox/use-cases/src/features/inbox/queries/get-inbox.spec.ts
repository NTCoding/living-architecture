import { describe, expect, it } from 'vitest'
import { AttentionFeedLoader } from '../data-access/inbox/attention-feed-loader'
import { GetInbox } from './get-inbox'

function createSampleEpicSummary(issueNumbers: readonly number[]) {
  return {
    slug: 'epic-a',
    code: 'E-01',
    title: 'Epic A',
    summary: 'Summary',
    stage: 'prd' as const,
    phase: { status: 'drafting' as const },
    archiveState: 'active' as const,
    openThreadCount: 0,
    unreadAgentEditCount: 0,
    activeDocType: 'prd' as const,
    githubIssueNumbers: issueNumbers,
    updatedAt: '2026-11-29T10:00:00.000Z',
  }
}

function createSampleChangeRequest() {
  return {
    number: 599,
    title: 'PR #599',
    state: 'open' as const,
    isDraft: false,
    url: 'https://github.com/NTCoding/living-architecture/pull/599',
    linkedTicketNumbers: [401],
    reviewDecision: 'approved' as const,
    updatedAt: '2026-11-29T09:00:00.000Z',
  }
}

describe('GetInbox', () => {
  it('returns prioritized attention items including read items by default', async () => {
    const query = new GetInbox(
      new AttentionFeedLoader({
        listEpicSummaries: () => Promise.resolve([createSampleEpicSummary([401])]),
        listExecutionRuns: () => Promise.resolve([]),
        listOpenThreads: () => Promise.resolve([]),
        listUnreadAgentEdits: () => Promise.resolve([]),
        listOpenChangeRequests: (ticketNumbers) => {
          expect(ticketNumbers).toStrictEqual([401])
          return Promise.resolve([createSampleChangeRequest()])
        },
      }),
    )

    const result = await query.execute({})

    expect(result.inbox.unreadCount).toBe(1)
    expect(result.inbox.items).toHaveLength(2)
  })

  it('omits read items when includeRead is false', async () => {
    const query = new GetInbox(
      new AttentionFeedLoader({
        listEpicSummaries: () => Promise.resolve([createSampleEpicSummary([401])]),
        listExecutionRuns: () => Promise.resolve([]),
        listOpenThreads: () => Promise.resolve([]),
        listUnreadAgentEdits: () => Promise.resolve([]),
        listOpenChangeRequests: () => Promise.resolve([createSampleChangeRequest()]),
      }),
    )

    const result = await query.execute({ includeRead: false })

    expect(result.inbox.items.map((item) => item.id)).toStrictEqual(['stage-approval:epic-a'])
  })

  it('skips change-request lookup when no epic links an issue', async () => {
    const askedForNumbers: (readonly number[])[] = []
    const query = new GetInbox(
      new AttentionFeedLoader({
        listEpicSummaries: () => Promise.resolve([createSampleEpicSummary([])]),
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

    expect(result.inbox.items.map((item) => item.id)).toStrictEqual(['stage-approval:epic-a'])
    expect(askedForNumbers).toStrictEqual([])
  })
})
