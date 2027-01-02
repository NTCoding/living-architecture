import { describe, expect, it } from 'vitest'
import { CommentThread } from '../index'
import { threadSnapshot } from './__fixtures__/comment-thread-snapshot'

describe('CommentThread.markRead', () => {
  it('sets the read mark to the newest message', () => {
    const marked = CommentThread.fromSnapshot(threadSnapshot({})).markRead()

    expect(marked.toSnapshot().lastReadMessageId).toBe('M-02')
  })

  it('returns the same thread when the read mark is already at the newest message', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-02' }))

    expect(thread.markRead()).toBe(thread)
  })
})

describe('CommentThread.unreadMessages', () => {
  const AGENT_REPLY = {
    messageId: 'M-03',
    author: 'agent',
    body: 'Done.',
    nowIso: '2026-11-20T10:00:00.000Z',
  } as const

  it('returns the messages after the read mark', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-01' }))

    expect(thread.unreadMessages().map((message) => message.id)).toStrictEqual(['M-02'])
  })

  it('returns no message when the read mark is at the newest message', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-02' }))

    expect(thread.unreadMessages()).toStrictEqual([])
  })

  it('returns no message for a thread that has no read mark', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({}))

    expect(thread.unreadMessages()).toStrictEqual([])
  })

  it('returns no message after the person replied', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-01' }))

    expect(thread.reply({ ...AGENT_REPLY, author: 'human' }).unreadMessages()).toStrictEqual([])
  })

  it('returns the first reply of the agent to a new comment', () => {
    const thread = CommentThread.fromNewThread({
      id: 'T-09',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: threadSnapshot({}).anchor,
      messageId: 'M-01',
      author: 'human',
      body: 'Who reads this?',
      nowIso: '2026-11-20T09:00:00.000Z',
    })

    const unread = thread.reply(AGENT_REPLY).unreadMessages()

    expect(unread.map((message) => message.id)).toStrictEqual(['M-03'])
  })
})
