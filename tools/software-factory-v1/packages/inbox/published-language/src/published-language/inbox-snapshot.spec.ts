import { describe, expect, it } from 'vitest'
import { parseInboxSnapshot } from './inbox-snapshot'

describe('parseInboxSnapshot', () => {
  it('accepts a snapshot with an item of every kind', () => {
    const result = parseInboxSnapshot({
      unreadCount: 5,
      items: [
        {
          id: 'execution-suspended:1',
          kind: 'execution-suspended',
          urgencyRank: 1,
          title: 'The implementer agent needs 2 answers',
          subtitle: 'Persist workflow snapshot checkpoints',
          deepLink: { screen: 'execution', epicSlug: 'living-architecture-v2', issueNumber: 411 },
          epicSlug: 'living-architecture-v2',
          timestamp: '2026-11-29T10:15:00.000Z',
          runId: 'run-411',
          issueNumber: 411,
        },
        {
          id: 'execution-failed:2',
          kind: 'execution-failed',
          urgencyRank: 1,
          title: 'The agents failed to finish the ticket',
          subtitle: 'Emit structured run logs',
          deepLink: { screen: 'execution', issueNumber: 412 },
          timestamp: '2026-11-29T10:12:00.000Z',
          runId: 'run-412',
          issueNumber: 412,
        },
        {
          id: 'agent-work:living-architecture-v2',
          kind: 'prd-agent-reply',
          urgencyRank: 2,
          title: 'The agent replied to one of your comments',
          subtitle: 'Living Architecture V2',
          deepLink: {
            screen: 'planning-workspace',
            epicSlug: 'living-architecture-v2',
            docType: 'prd',
            threadId: 'T-01',
          },
          epicSlug: 'living-architecture-v2',
          timestamp: '2026-11-29T10:05:00.000Z',
        },
        {
          id: 'stage-approval:e1',
          kind: 'stage-approval-ready',
          urgencyRank: 3,
          title: 'The PRD is ready for your approval',
          subtitle: 'Epic 1',
          deepLink: { screen: 'planning-workspace', epicSlug: 'e1', docType: 'prd' },
          epicSlug: 'e1',
          timestamp: '2026-11-29T09:55:00.000Z',
          stage: 'prd',
        },
        {
          id: 'cr-review:599',
          kind: 'change-request-ready-for-review',
          urgencyRank: 4,
          title: 'Pull request #599 is ready for your review',
          subtitle: 'Add extractor pipeline',
          deepLink: { screen: 'execution', issueNumber: 405 },
          timestamp: '2026-11-29T09:30:00.000Z',
          prNumber: 599,
          prUrl: 'https://github.com/NTCoding/living-architecture/pull/599',
        },
      ],
    })

    expect(result.success).toBe(true)
  })

  it('reports the field of a snapshot with a negative unread count', () => {
    const result = parseInboxSnapshot({
      unreadCount: -1,
      items: [{ kind: 'unknown-kind' }],
    })

    expect(result).toStrictEqual({
      success: false,
      issues: expect.arrayContaining([expect.stringContaining('unreadCount')]),
    })
  })

  it('keeps the reason why there is no connection to GitHub', () => {
    const inbox = {
      unreadCount: 0,
      items: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }

    expect(parseInboxSnapshot(inbox)).toStrictEqual({ success: true, data: inbox })
  })
})
