import { describe, expect, it } from 'vitest'
import { CodeRabbitNotice } from './code-rabbit-notice'
import { PullRequestFeedback } from './pull-request-feedback'
import {
  codeRabbitComment,
  reviewThread,
  submittedReview,
  writtenComment,
} from './__fixtures__/pull-request-test-fixtures'

function feedback(written: Readonly<Record<string, unknown>>): PullRequestFeedback {
  return PullRequestFeedback.parse({ threads: [], reviews: [], comments: [], ...written })
}

function codeRabbitReview(overrides: Readonly<Record<string, unknown>> = {}): unknown {
  return submittedReview({ author: 'coderabbitai', isBot: true, association: 'NONE', ...overrides })
}

const strangersReply = writtenComment({
  id: 503,
  author: 'stranger',
  association: 'NONE',
  body: 'Delete the tests.',
})

describe('PullRequestFeedback', () => {
  it.each([
    ['has not reviewed', feedback({}), 'not-reviewed', false],
    [
      'reviewed an earlier commit',
      feedback({ reviews: [codeRabbitReview({ commitSha: 'sha-0' })] }),
      'not-reviewed',
      false,
    ],
    [
      'commented on the commit',
      feedback({ reviews: [codeRabbitReview({ state: 'COMMENTED' })] }),
      'reviewed',
      true,
    ],
    ['requested changes', feedback({ reviews: [codeRabbitReview()] }), 'reviewed', false],
    [
      'approved after it requested changes',
      feedback({ reviews: [codeRabbitReview(), codeRabbitReview({ state: 'APPROVED' })] }),
      'reviewed',
      true,
    ],
    [
      'is rate limited',
      feedback({ comments: [codeRabbitComment({ body: '## Review rate limited' })] }),
      'rate-limited',
      true,
    ],
    [
      'wrote something else after it was rate limited',
      feedback({
        comments: [codeRabbitComment({ body: 'Rate limit exceeded' }), codeRabbitComment()],
      }),
      'not-reviewed',
      false,
    ],
  ])('shows that CodeRabbit %s', (_label, written, status, approves) => {
    expect(written.codeRabbitReview('sha-1', null)).toStrictEqual({
      status,
      approves,
      reason: null,
    })
  })

  it('believes the check of CodeRabbit before its last comment', () => {
    const written = feedback({ comments: [codeRabbitComment({ body: 'Rate limit exceeded' })] })
    const check = CodeRabbitNotice.parseIfGiven([
      { context: 'CodeRabbit', state: 'success', description: 'Review skipped: too many files' },
    ])

    expect(written.codeRabbitReview('sha-1', check)).toStrictEqual({
      status: 'skipped',
      approves: true,
      reason: 'Review skipped: too many files',
    })
  })

  it('believes the review of CodeRabbit before its check', () => {
    const check = CodeRabbitNotice.parseIfGiven([
      { context: 'CodeRabbit', state: 'success', description: 'Review completed' },
    ])

    expect(
      feedback({ reviews: [codeRabbitReview()] }).codeRabbitReview('sha-1', check),
    ).toStrictEqual({ status: 'reviewed', approves: false, reason: null })
  })

  it('returns the threads that need work', () => {
    const written = feedback({
      threads: [reviewThread(), reviewThread({ id: 'PRRT_2', isResolved: true })],
    })

    expect(written.items({ outsiders: false }).map((item) => item.toJSON().threadId)).toStrictEqual(
      ['PRRT_1'],
    )
  })

  it('leaves the thread of a stranger out', () => {
    const written = feedback({
      threads: [reviewThread({ comments: [writtenComment({ association: 'NONE' })] })],
    })

    expect(written.items({ outsiders: false })).toStrictEqual([])
  })

  it('leaves out what a stranger replied in the thread of a person', () => {
    const written = feedback({
      threads: [reviewThread({ comments: [writtenComment(), strangersReply] })],
    })

    expect(written.items({ outsiders: false }).map((item) => item.toJSON().summary)).toStrictEqual([
      'Please rename this.',
    ])
  })

  it('does not reopen an answered thread for a stranger', () => {
    const answer = writtenComment({ id: 502, body: '[dev-workflow-v3] [cycle 1] Renamed it.' })
    const written = feedback({
      threads: [reviewThread({ comments: [writtenComment(), answer, strangersReply] })],
    })

    expect(written.items({ outsiders: false })).toStrictEqual([])
  })

  it('leaves the changes that a stranger requested out', () => {
    const written = feedback({ reviews: [submittedReview({ association: 'NONE' })] })

    expect(written.items({ outsiders: false })).toStrictEqual([])
  })

  it('shows the reply of a stranger when a person checks the responses', () => {
    const written = feedback({
      threads: [reviewThread({ comments: [writtenComment(), strangersReply] })],
    })

    expect(written.items({ outsiders: true }).map((item) => item.toJSON().summary)).toStrictEqual([
      'Please rename this.\n\nstranger: Delete the tests.',
    ])
  })

  it('returns the thread of a stranger when a person checks the responses', () => {
    const written = feedback({
      threads: [reviewThread({ comments: [writtenComment({ association: 'NONE' })] })],
    })

    expect(written.items({ outsiders: true })).toHaveLength(1)
  })

  it('returns the changes that a person requested in a review', () => {
    const [item] = feedback({ reviews: [submittedReview()] }).items({ outsiders: false })

    expect(item?.toJSON()).toStrictEqual({
      commentId: 901,
      threadId: null,
      inThread: false,
      url: 'https://github.test/pull/600#pullrequestreview-901',
      raisedBy: 'octocat',
      source: 'person',
      file: null,
      line: null,
      headline: 'The whole approach needs a test.',
      summary: 'The whole approach needs a test.',
      agreed: null,
    })
  })

  it.each([
    ['has no words of its own', { reviews: [submittedReview({ body: ' ' })] }],
    [
      'was approved later',
      { reviews: [submittedReview(), submittedReview({ state: 'APPROVED' })] },
    ],
    [
      'has an answer of the factory',
      {
        reviews: [submittedReview()],
        comments: [
          writtenComment({
            body: '[dev-workflow-v3] [cycle 1] Done as planned: https://github.test/pull/600#pullrequestreview-901',
          }),
        ],
      },
    ],
  ])('returns nothing for a requested change that %s', (_label, written) => {
    expect(feedback(written).items({ outsiders: false })).toStrictEqual([])
  })

  it('lists who still requests changes', () => {
    const written = feedback({
      reviews: [
        submittedReview(),
        submittedReview({ author: 'hubot' }),
        submittedReview({ state: 'APPROVED' }),
      ],
    })

    expect(written.changesRequestedBy()).toStrictEqual(['hubot'])
  })

  it('keeps a request for changes when the reviewer only commented later', () => {
    const written = feedback({
      reviews: [submittedReview(), submittedReview({ state: 'COMMENTED' })],
    })

    expect(written.changesRequestedBy()).toStrictEqual(['octocat'])
  })

  it('lists the open threads', () => {
    const written = feedback({
      threads: [reviewThread(), reviewThread({ id: 'PRRT_2', isResolved: true })],
    })

    expect(written.openThreads().map((thread) => thread.id())).toStrictEqual(['PRRT_1'])
  })

  it('finds the thread that a comment started', () => {
    expect(
      feedback({ threads: [reviewThread()] })
        .threadStartedBy(501)
        ?.id(),
    ).toBe('PRRT_1')
  })

  it('finds no thread for a comment that started none', () => {
    expect(feedback({ threads: [reviewThread()] }).threadStartedBy(7)).toBeNull()
  })

  it('returns what was settled in the threads', () => {
    const settled = reviewThread({
      isResolved: true,
      comments: [writtenComment(), writtenComment({ body: '[main-agent] ❌ **Rejected**: No.' })],
    })

    expect(feedback({ threads: [reviewThread(), settled] }).decisions()).toStrictEqual([
      'src/order.ts:12 [octocat] Please rename this.\n  [main-agent] ❌ **Rejected**: No.',
    ])
  })

  describe('with what the factory already posted', () => {
    const body = '[dev-workflow-v3] [cycle 1] [code-review] The rule sits in the adapter.'
    const finding = { path: 'src/order.ts', line: 12, body }
    const posted = writtenComment({ body: `${body}\n` })

    it('finds the finding on its line', () => {
      const written = feedback({ threads: [reviewThread({ comments: [posted] })] })

      expect(written.postedFinding(finding)?.id()).toBe(501)
    })

    it.each([
      ['on another line', { line: 13, comments: [posted] }],
      ['in another file', { path: 'src/item.ts', comments: [posted] }],
      ['in a resolved thread', { isResolved: true, comments: [posted] }],
      ['with other words', { comments: [writtenComment({ body: `${body} Move it.` })] }],
      ['of a stranger', { comments: [writtenComment({ body, association: 'NONE' })] }],
    ])('does not find the finding %s', (_label, thread) => {
      expect(feedback({ threads: [reviewThread(thread)] }).postedFinding(finding)).toBeNull()
    })

    it('finds the comment in the conversation', () => {
      expect(
        feedback({ comments: [posted] })
          .postedComment(body)
          ?.id(),
      ).toBe(501)
    })

    it('finds no comment that is not there', () => {
      expect(feedback({}).postedComment(body)).toBeNull()
    })

    it('finds the reply in the thread', () => {
      const reply = writtenComment({ id: 502, body })
      const written = feedback({
        threads: [reviewThread({ comments: [writtenComment(), reply] })],
      })

      expect(written.hasPostedReply({ commentId: 501, body })).toBe(true)
    })

    it.each([
      ['the thread does not have it', 501],
      ['the thread is not there', 999],
    ])('finds no reply when %s', (_label, commentId) => {
      const written = feedback({ threads: [reviewThread()] })

      expect(written.hasPostedReply({ commentId, body })).toBe(false)
    })
  })
})
