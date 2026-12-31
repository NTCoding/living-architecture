import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { CommentThread, Epic } from '../index'

const ANCHOR = {
  quote: 'refractive frosted glass panels',
  prefix: 'paired with ',
  suffix: '.',
  headingPath: 'PRD: Software Factory UX',
} as const

function threadSnapshot(overrides: Partial<CommentThreadSnapshot>): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    anchor: ANCHOR,
    anchorState: 'attached',
    status: 'open',
    messages: [
      {
        id: 'M-01',
        author: 'human',
        body: 'Say it plainer.',
        createdAt: '2026-11-20T09:00:00.000Z',
      },
      {
        id: 'M-02',
        author: 'agent',
        body: 'Plainer wording below.',
        createdAt: '2026-11-20T09:30:00.000Z',
      },
    ],
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T09:30:00.000Z',
    ...overrides,
  }
}

function epicWithThreads(threads: readonly CommentThreadSnapshot[]): Epic {
  return Epic.rehydrate({
    epic: {
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-20T09:00:00.000Z',
    },
    documents: [],
    threads,
    agentEdits: [],
    questions: [],
    agentRequests: [],
    loadedRevision: 'rev-1',
  })
}

function epicWithThread(thread: CommentThreadSnapshot): Epic {
  return epicWithThreads([thread])
}

describe('CommentThread.markRead', () => {
  it('marks the newest message as the read mark', () => {
    const marked = CommentThread.fromSnapshot(threadSnapshot({})).markRead()

    expect(marked.toSnapshot().lastReadMessageId).toBe('M-02')
  })

  it('reports the messages after the read mark as unread', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-01' }))

    expect(thread.unreadMessages().map((message) => message.id)).toStrictEqual(['M-02'])
  })

  it('reports no unread messages when the read mark is at the newest message', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-02' }))

    expect(thread.unreadMessages()).toStrictEqual([])
  })

  it('reports no unread messages for a thread that predates read marks', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({}))

    expect(thread.unreadMessages()).toStrictEqual([])
  })

  it('keeps the thread unchanged when the read mark is already at the newest message', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-02' }))

    expect(thread.markRead()).toBe(thread)
  })
})

describe('CommentThread read mark of the person who writes', () => {
  const AGENT_REPLY = {
    messageId: 'M-03',
    author: 'agent',
    body: 'Done.',
    nowIso: '2026-11-20T10:00:00.000Z',
  } as const

  it('counts nothing as new after the person replied', () => {
    const thread = CommentThread.fromSnapshot(threadSnapshot({ lastReadMessageId: 'M-01' }))

    expect(thread.reply({ ...AGENT_REPLY, author: 'human' }).unreadMessages()).toStrictEqual([])
  })

  it('counts the first agent reply to a new comment as new', () => {
    const thread = CommentThread.fromNewThread({
      id: 'T-09',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: ANCHOR,
      messageId: 'M-01',
      author: 'human',
      body: 'Who reads this?',
      nowIso: '2026-11-20T09:00:00.000Z',
    })

    const unread = thread.reply(AGENT_REPLY).unreadMessages()

    expect(unread.map((message) => message.id)).toStrictEqual(['M-03'])
  })
})

describe('Epic.markCommentThreadRead', () => {
  it('stores the newest message id as lastReadMessageId returning changed true', () => {
    const epic = epicWithThread(threadSnapshot({ lastReadMessageId: 'M-01' }))

    const marked = epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(marked.changed).toBe(true)
    expect(marked.thread.lastReadMessageId).toBe('M-02')
    expect(epic.toThreadSnapshots()[0]?.lastReadMessageId).toBe('M-02')
  })

  it('leaves the other threads of the epic carrying no read mark', () => {
    const epic = epicWithThreads([
      threadSnapshot({ lastReadMessageId: 'M-01' }),
      threadSnapshot({
        id: 'T-02',
        messages: [
          {
            id: 'N-01',
            author: 'agent',
            body: 'A second thread.',
            createdAt: '2026-11-20T09:10:00.000Z',
          },
        ],
      }),
    ])

    epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(epic.toThreadSnapshots().map((thread) => thread.lastReadMessageId)).toStrictEqual([
      'M-02',
      undefined,
    ])
  })

  it('reports no change when every message of the thread is already read', () => {
    const epic = epicWithThread(threadSnapshot({ lastReadMessageId: 'M-02' }))

    expect(epic.markCommentThreadRead({ threadId: 'T-01' }).changed).toBe(false)
  })

  it('leaves the thread content time untouched when marking a thread read', () => {
    const epic = epicWithThread(threadSnapshot({}))

    epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(epic.toThreadSnapshots()[0]?.updatedAt).toBe('2026-11-20T09:30:00.000Z')
    expect(epic.toSnapshot().updatedAt).toBe('2026-11-20T09:00:00.000Z')
  })
})
