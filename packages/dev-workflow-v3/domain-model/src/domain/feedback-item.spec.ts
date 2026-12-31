import { describe, expect, it } from 'vitest'
import { FeedbackItem } from './feedback-item'
import { PullRequestComment } from './pull-request-comment'
import { writtenComment } from './__fixtures__/pull-request-test-fixtures'

const inThread = { threadId: 'PRRT_1', file: 'src/order.ts', line: 12 }

const inConversation = { threadId: null, file: null, line: null }

function itemAt(
  place: typeof inThread | typeof inConversation,
  comment: Readonly<Record<string, unknown>> = {},
): FeedbackItem {
  return FeedbackItem.from(PullRequestComment.parse(writtenComment(comment)), place, {
    words: 'Please rename this.\n\nhubot: To what?',
    agreed: 'The name is wrong.',
  })
}

describe('FeedbackItem', () => {
  it('shows who asked for what', () => {
    expect(itemAt(inThread).toJSON()).toStrictEqual({
      commentId: 501,
      threadId: 'PRRT_1',
      inThread: true,
      url: 'https://github.test/pull/600#discussion_r501',
      raisedBy: 'octocat',
      source: 'person',
      file: 'src/order.ts',
      line: 12,
      headline: 'Please rename this.',
      summary: 'Please rename this.\n\nhubot: To what?',
      agreed: 'The name is wrong.',
    })
  })

  it('is not in a thread when it is in the conversation', () => {
    expect(itemAt(inConversation).toJSON().inThread).toBe(false)
  })

  it.each([
    ['OWNER', false],
    ['NONE', true],
  ])('knows whether the writer with the association %s is an outsider', (association, expected) => {
    expect(itemAt(inThread, { association }).isFromOutsider()).toBe(expected)
  })
})
