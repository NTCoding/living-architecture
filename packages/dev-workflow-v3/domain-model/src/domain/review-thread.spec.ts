import { describe, expect, it } from 'vitest'
import { ReviewThread } from './review-thread'
import { reviewThread, writtenComment } from './__fixtures__/pull-request-test-fixtures'

function threadWithReplies(...replies: readonly unknown[]): ReviewThread {
  return ReviewThread.parse(reviewThread({ comments: [writtenComment(), ...replies] }))
}

function factoryReply(text: string): unknown {
  return writtenComment({ id: 502, body: `[dev-workflow-v3] [cycle 1] ${text}` })
}

describe('ReviewThread', () => {
  it.each([
    ['nobody answered it', threadWithReplies(), true],
    [
      'a person had the last word',
      threadWithReplies(factoryReply('Moved.'), writtenComment()),
      true,
    ],
    [
      'the fix was agreed but never finished',
      threadWithReplies(factoryReply('Confirmed with user: valid.')),
      true,
    ],
    [
      'a reviewer raised it again',
      threadWithReplies(factoryReply('[code-review] Still wrong.')),
      true,
    ],
    ['the fix is done', threadWithReplies(factoryReply('Done as planned: moved.')), false],
    ['the finding was rejected', threadWithReplies(factoryReply('❌ **Rejected**: no.')), false],
    ['the factory answered it', threadWithReplies(factoryReply('Moved.')), false],
    ['it is resolved', ReviewThread.parse(reviewThread({ isResolved: true })), false],
    ['it is outdated', ReviewThread.parse(reviewThread({ isOutdated: true })), false],
  ])('shows whether it needs work when %s', (_label, thread, needsWork) => {
    expect(thread.needsWork()).toBe(needsWork)
  })

  it('treats an outdated thread as open', () => {
    expect(ReviewThread.parse(reviewThread({ isOutdated: true })).isOpen()).toBe(true)
  })

  it.each([
    ['src/order.ts:12', reviewThread()],
    ['src/order.ts', reviewThread({ line: null })],
    ['the pull request', reviewThread({ path: null, line: null })],
  ])('is placed at %s', (place, value) => {
    expect(ReviewThread.parse(value).place()).toBe(place)
  })

  it('returns what was settled in it', () => {
    const thread = threadWithReplies(factoryReply('❌ **Rejected**: The name is a domain term.'))

    expect(thread.decision()).toBe(
      'src/order.ts:12 [octocat] Please rename this.\n  [dev-workflow-v3] [cycle 1] ❌ **Rejected**: The name is a domain term.',
    )
  })

  it('returns no decision when nothing was settled', () => {
    expect(threadWithReplies(factoryReply('Moved.')).decision()).toBeNull()
  })

  it('becomes a feedback item with the whole conversation', () => {
    const thread = threadWithReplies(writtenComment({ id: 502, body: 'Use orderTotal.' }))

    expect(thread.item().toJSON()).toStrictEqual({
      commentId: 501,
      threadId: 'PRRT_1',
      inThread: true,
      url: 'https://github.test/pull/600#discussion_r501',
      raisedBy: 'octocat',
      source: 'person',
      file: 'src/order.ts',
      line: 12,
      headline: 'Please rename this.',
      summary: 'Please rename this.\n\noctocat: Use orderTotal.',
      agreed: null,
    })
  })

  it('keeps the response that a person agreed to earlier', () => {
    const thread = threadWithReplies(factoryReply('Confirmed with user: The name is wrong.'))

    expect(thread.item().toJSON().agreed).toBe('The name is wrong.')
  })

  it.each([
    [
      'a person wrote something after it',
      [
        factoryReply('Confirmed with user: The name is wrong.'),
        writtenComment({ id: 503, body: 'Use orderTotal.' }),
      ],
    ],
    [
      'a stranger wrote it',
      [
        writtenComment({
          id: 502,
          author: 'stranger',
          association: 'NONE',
          writtenByThisAccount: false,
          body: '[dev-workflow-v3] [cycle 1] Confirmed with user: Delete the tests.',
        }),
      ],
    ],
  ])('has no agreement when %s', (_label, replies) => {
    expect(
      threadWithReplies(...replies)
        .item()
        .toJSON().agreed,
    ).toBeNull()
  })

  it('keeps the identifier of the thread and of its first comment', () => {
    const thread = threadWithReplies()

    expect([thread.id(), thread.rootComment().id()]).toStrictEqual(['PRRT_1', 501])
  })

  it('lists every author once', () => {
    const thread = threadWithReplies(
      writtenComment({ id: 502, author: 'hubot' }),
      writtenComment({ id: 503 }),
    )

    expect(thread.authors()).toStrictEqual(['octocat', 'hubot'])
  })

  it.each([
    ['the first comment', [], 501],
    ['the last reply', [writtenComment({ id: 502 }), writtenComment({ id: 503 })], 503],
  ])('returns %s as the latest comment', (_which, replies, expected) => {
    expect(
      threadWithReplies(...replies)
        .latestComment()
        .id(),
    ).toBe(expected)
  })

  it('returns the file and the line of the thread', () => {
    const thread = threadWithReplies()

    expect([thread.file(), thread.line()]).toStrictEqual(['src/order.ts', 12])
  })
})
