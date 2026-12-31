import { describe, expect, it } from 'vitest'
import { CollectFeedback } from './collect-feedback'
import {
  conversation,
  reviewThread,
  submittedReview,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'
import { feedbackItem } from './__fixtures__/feedback-test-fixtures'

const request = { pullRequestNumber: 549, known: [], includeOutsiders: true }

async function collected(
  written: Parameters<typeof conversation>[0],
  overrides: Partial<Parameters<CollectFeedback['execute']>[0]> = {},
) {
  return await new CollectFeedback(async () => conversation(written)).execute({
    ...request,
    ...overrides,
  })
}

const strangersThread = reviewThread({
  comments: [writtenComment({ author: 'stranger', association: 'NONE' })],
})

describe('CollectFeedback', () => {
  it('returns the open threads as feedback', async () => {
    const { items } = await collected({ threads: [reviewThread()] })

    expect(items).toStrictEqual([
      {
        reviewer: 'octocat',
        source: 'person',
        file: 'src/order.ts',
        line: 3,
        rule: null,
        headline: 'Use the port.',
        summary: 'Use the port.',
        commentId: 4306,
        threadId: 'PRRT_1',
        url: 'https://github.test/pull/549#discussion_r4306',
        inThread: true,
        agreed: null,
      },
    ])
  })

  it('returns a request for changes as feedback outside a thread', async () => {
    const { items } = await collected({ reviews: [submittedReview()] })

    expect(items).toStrictEqual([
      expect.objectContaining({ commentId: 901, threadId: null, inThread: false }),
    ])
  })

  it('finds the thread of a finding that the run already has', async () => {
    const { items } = await collected(
      { threads: [reviewThread({ comments: [writtenComment({ id: 501 })] })] },
      { known: [feedbackItem({ threadId: null })] },
    )

    expect(items).toStrictEqual([feedbackItem({ threadId: 'PRRT_1' })])
  })

  it('keeps a known finding that is not in a thread', async () => {
    const { items } = await collected({}, { known: [feedbackItem({ threadId: null })] })

    expect(items).toStrictEqual([feedbackItem({ threadId: null })])
  })

  it.each([
    [true, 1],
    [false, 0],
  ])('counts the thread of a stranger when outsiders are %s', async (includeOutsiders, count) => {
    const { items } = await collected({ threads: [strangersThread] }, { includeOutsiders })

    expect(items).toHaveLength(count)
  })

  it('lists the threads that are open', async () => {
    const { openThreads } = await collected({ threads: [reviewThread()] })

    expect(openThreads).toStrictEqual([
      'src/order.ts:3 [octocat] Use the port. https://github.test/pull/549#discussion_r4306',
    ])
  })

  it('lists who still requests changes', async () => {
    const { changesRequestedBy } = await collected({ reviews: [submittedReview()] })

    expect(changesRequestedBy).toStrictEqual(['octocat'])
  })

  it('lists what was decided in the threads', async () => {
    const agreed = writtenComment({
      id: 4307,
      body: '[dev-workflow-v3] [cycle 1] Confirmed with user: The port replaces the client.',
    })
    const { decisions } = await collected({
      threads: [reviewThread({ comments: [writtenComment(), agreed] })],
    })

    expect(decisions).toStrictEqual([
      expect.stringContaining('Confirmed with user: The port replaces the client.'),
    ])
  })
})
