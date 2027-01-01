import { describe, expect, it } from 'vitest'
import { parseInboxSnapshot } from './inbox-snapshot'

describe('parseInboxSnapshot', () => {
  it('accepts a snapshot with an item of every kind', () => {
    const result = parseInboxSnapshot({
      unreadCount: 6,
      items: [
        {
          id: 'execution-suspended:1',
          kind: 'execution-suspended',
          urgencyRank: 1,
          title: '#411 has a question for you',
          subtitle: 'Needs decision on cache key prefix',
          deepLink: { screen: 'execution', epicSlug: 'living-architecture-v2', issueNumber: 411 },
          epicSlug: 'living-architecture-v2',
          timestamp: '2026-11-29T10:15:00.000Z',
          unread: true,
          runId: 'run-411',
          issueNumber: 411,
        },
        {
          id: 'execution-failed:2',
          kind: 'execution-failed',
          urgencyRank: 1,
          title: '#412 failed',
          subtitle: 'The push was rejected.',
          deepLink: { screen: 'execution', issueNumber: 412 },
          timestamp: '2026-11-29T10:12:00.000Z',
          unread: true,
          runId: 'run-412',
          issueNumber: 412,
        },
        {
          id: 'run-anomaly:2',
          kind: 'execution-anomaly',
          urgencyRank: 4,
          title: '#409 is slow',
          subtitle: 'The AI review already takes 30 minutes.',
          deepLink: { screen: 'execution', epicSlug: 'living-architecture-v2', issueNumber: 409 },
          epicSlug: 'living-architecture-v2',
          timestamp: '2026-11-29T10:10:00.000Z',
          unread: true,
          runId: 'run-409',
          issueNumber: 409,
          anomalySummary: 'The AI review already takes 30 minutes.',
        },
        {
          id: 'prd-reply:T-01',
          kind: 'prd-agent-reply',
          urgencyRank: 3,
          title: 'The agent replied to your comment on the PRD',
          subtitle: 'The PRD has the new requirement.',
          deepLink: {
            screen: 'planning-workspace',
            epicSlug: 'living-architecture-v2',
            docType: 'prd',
            threadId: 'T-01',
          },
          epicSlug: 'living-architecture-v2',
          timestamp: '2026-11-29T10:05:00.000Z',
          unread: true,
          docType: 'prd',
          threadId: 'T-01',
        },
        {
          id: 'stage-questions:e2',
          kind: 'stage-questions-ready',
          urgencyRank: 2,
          title: 'The agent has questions about the problem definition',
          subtitle: 'Answer them, and the agent writes the draft.',
          deepLink: { screen: 'planning-workspace', epicSlug: 'e2', docType: 'problem-definition' },
          epicSlug: 'e2',
          timestamp: '2026-11-29T09:57:00.000Z',
          unread: true,
          stage: 'problem-definition',
        },
        {
          id: 'stage-approval:e1',
          kind: 'stage-approval-ready',
          urgencyRank: 2,
          title: 'The PRD is ready for your review',
          subtitle: 'Approve it, or comment on what has to change.',
          deepLink: { screen: 'planning-workspace', epicSlug: 'e1', docType: 'prd' },
          epicSlug: 'e1',
          timestamp: '2026-11-29T09:55:00.000Z',
          unread: true,
          stage: 'prd',
        },
        {
          id: 'cr-review:599',
          kind: 'change-request-ready-for-review',
          urgencyRank: 2,
          title: 'Add the extractor pipeline',
          subtitle: 'Pull request #599 is ready for your review.',
          deepLink: { screen: 'execution', epicSlug: 'e1', issueNumber: 405 },
          epicSlug: 'e1',
          timestamp: '2026-11-29T09:30:00.000Z',
          unread: false,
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

  it('keeps the reason why GitHub gave no answer', () => {
    const inbox = {
      unreadCount: 0,
      items: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }

    expect(parseInboxSnapshot(inbox)).toStrictEqual({ success: true, data: inbox })
  })
})
