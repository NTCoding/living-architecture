import { describe, expect, it } from 'vitest'
import { AnswerFeedback } from './answer-feedback'
import { feedbackItem, recordedPullRequest } from './__fixtures__/feedback-test-fixtures'

const resolution = {
  commentId: 501,
  outcome: 'addressed',
  response: 'Moved the rule.',
} as const

const answer = {
  pullRequestNumber: 600,
  cycleNumber: 2,
  item: feedbackItem(),
  resolution,
  planned: true,
}

async function writtenFor(overrides: Partial<Parameters<AnswerFeedback['execute']>[0]>) {
  const pullRequest = recordedPullRequest()
  await new AnswerFeedback(
    pullRequest.replyToReviewComment,
    pullRequest.commentOnPullRequest,
  ).execute({ ...answer, ...overrides })
  return pullRequest.written
}

describe('AnswerFeedback', () => {
  it('replies in the thread of the feedback', async () => {
    expect(await writtenFor({})).toStrictEqual([
      'reply to 501: [dev-workflow-v3] [cycle 2] Done as planned: Moved the rule.',
    ])
  })

  it('does not claim a plan when nobody approved one', async () => {
    expect(await writtenFor({ planned: false })).toStrictEqual([
      'reply to 501: [dev-workflow-v3] [cycle 2] Moved the rule.',
    ])
  })

  it('does not claim that a part of the work is everything', async () => {
    expect(
      await writtenFor({ resolution: { ...resolution, outcome: 'partly-addressed' } }),
    ).toStrictEqual(['reply to 501: [dev-workflow-v3] [cycle 2] Moved the rule.'])
  })

  it.each([
    [
      'the link to the feedback',
      'https://github.test/pull/600#pullrequestreview-901',
      'https://github.test/pull/600#pullrequestreview-901',
    ],
    ['the headline of feedback without a link', '', 'A domain decision sits in the adapter.'],
  ])('writes %s under the response when there is no thread', async (_what, url, shown) => {
    expect(await writtenFor({ item: feedbackItem({ inThread: false, url }) })).toStrictEqual([
      `comment: [dev-workflow-v3] [cycle 2] Done as planned: Moved the rule.\n\nIn reply to: ${shown}`,
    ])
  })
})
