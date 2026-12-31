import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { Epic } from '../index'
import { threadSnapshot } from './__fixtures__/comment-thread-snapshot'

function epicWithThreads(...threads: readonly CommentThreadSnapshot[]): Epic {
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

describe('Epic.markCommentThreadRead', () => {
  it('stores the newest message of the thread as its read mark', () => {
    const epic = epicWithThreads(threadSnapshot({ lastReadMessageId: 'M-01' }))

    const marked = epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(marked.thread.lastReadMessageId).toBe('M-02')
    expect(epic.toThreadSnapshots()[0]?.lastReadMessageId).toBe('M-02')
  })

  it('reports a change when the thread had an unread message', () => {
    const epic = epicWithThreads(threadSnapshot({ lastReadMessageId: 'M-01' }))

    expect(epic.markCommentThreadRead({ threadId: 'T-01' }).changed).toBe(true)
  })

  it('reports no change when every message of the thread is already read', () => {
    const epic = epicWithThreads(threadSnapshot({ lastReadMessageId: 'M-02' }))

    expect(epic.markCommentThreadRead({ threadId: 'T-01' }).changed).toBe(false)
  })

  it('leaves the other threads of the epic without a read mark', () => {
    const epic = epicWithThreads(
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
    )

    epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(epic.toThreadSnapshots().map((thread) => thread.lastReadMessageId)).toStrictEqual([
      'M-02',
      undefined,
    ])
  })

  it('leaves the update time of the thread unchanged', () => {
    const epic = epicWithThreads(threadSnapshot({}))

    epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(epic.toThreadSnapshots()[0]?.updatedAt).toBe('2026-11-20T09:30:00.000Z')
  })

  it('leaves the update time of the epic unchanged', () => {
    const epic = epicWithThreads(threadSnapshot({}))

    epic.markCommentThreadRead({ threadId: 'T-01' })

    expect(epic.toSnapshot().updatedAt).toBe('2026-11-20T09:00:00.000Z')
  })
})
