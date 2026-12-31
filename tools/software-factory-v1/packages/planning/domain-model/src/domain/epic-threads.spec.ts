import { describe, expect, it } from 'vitest'
import {
  CommentThreadNotFoundError,
  CommentThreadResolvedError,
  Epic,
  PlanningDocumentNotFoundError,
} from '../index'

const ANCHOR = {
  quote: 'collaborative review',
  prefix: 'Enable ',
  suffix: ' inside workspace.',
  headingPath: '## Product Decision',
} as const

function newEpic(): Epic {
  return Epic.createNew({
    slug: 'software-factory-ux',
    code: 'EP-15',
    title: 'Software Factory UX',
    summary: 'Collaborative workspace.',
    nowIso: '2026-11-28T10:00:00.000Z',
  })
}

function epicWithoutDocuments(): Epic {
  return Epic.rehydrate({
    epic: newEpic().toSnapshot(),
    documents: [],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: [],
    loadedRevision: 'rev-1',
  })
}

function revisionOfThePrd(epic: Epic): string {
  const prd = epic.toDocumentSnapshots().find((document) => document.docType === 'prd')
  if (prd === undefined) {
    throw new RangeError('A new epic should hold a prd document.')
  }
  return prd.revision
}

function writePrd(epic: Epic, markdown: string) {
  return epic.writeDocument({
    docType: 'prd',
    markdown,
    expectedRevision: revisionOfThePrd(epic),
    status: 'draft',
    nowIso: '2026-11-28T10:03:00.000Z',
  })
}

function commentOnThePrd(epic: Epic) {
  return epic.addCommentThread({
    docType: 'prd',
    anchor: ANCHOR,
    body: 'Confirm scope.',
    author: 'human',
    nowIso: '2026-11-28T10:02:00.000Z',
  })
}

function resolvedCommentOnThePrd(epic: Epic) {
  return epic.resolveCommentThread({
    threadId: commentOnThePrd(epic).id,
    nowIso: '2026-11-28T10:03:00.000Z',
  })
}

function commentOnTheArchitecture(epic: Epic) {
  return epic.addCommentThread({
    docType: 'architecture',
    anchor: ANCHOR,
    body: 'Separate doc thread.',
    author: 'human',
    threadId: 'T-CUSTOM',
    messageId: 'm-custom',
    nowIso: '2026-11-28T10:02:30.000Z',
  })
}

describe('Epic.writeDocument', () => {
  it('detaches a comment on a document when a rewrite removes the words it quotes', () => {
    const epic = newEpic()
    writePrd(epic, 'Enable collaborative review inside workspace.')
    const thread = commentOnThePrd(epic)
    commentOnTheArchitecture(epic)

    const rewrite = writePrd(epic, 'Completely rewritten text.')

    expect(rewrite.detachedThreadIds).toStrictEqual([thread.id])
  })

  it('keeps a comment attached when a rewrite keeps the words it quotes', () => {
    const epic = newEpic()
    writePrd(epic, 'Enable collaborative review inside workspace.')
    commentOnThePrd(epic)

    const rewrite = writePrd(epic, 'Enable collaborative review inside workspace now.')

    expect(rewrite.detachedThreadIds).toStrictEqual([])
  })
})

describe('Epic.rehydrate', () => {
  it('has the comment threads of the snapshots', () => {
    const epic = newEpic()
    commentOnThePrd(epic)
    commentOnTheArchitecture(epic)

    const rehydrated = Epic.rehydrate({
      epic: epic.toSnapshot(),
      documents: epic.toDocumentSnapshots(),
      threads: epic.toThreadSnapshots(),
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(rehydrated.toThreadSnapshots()).toHaveLength(2)
    expect(rehydrated.toThreadSnapshots()).toStrictEqual(epic.toThreadSnapshots())
  })
})

describe('Epic.addCommentThread', () => {
  it('throws PlanningDocumentNotFoundError for a comment on a document it does not have', () => {
    expect(() => commentOnThePrd(epicWithoutDocuments())).toThrow(PlanningDocumentNotFoundError)
  })
})

describe('Epic.replyToCommentThread', () => {
  it('adds a reply after the messages of the thread it answers', () => {
    const epic = newEpic()
    const thread = commentOnThePrd(epic)
    commentOnTheArchitecture(epic)

    const replied = epic.replyToCommentThread({
      threadId: thread.id,
      author: 'agent',
      body: 'Answer',
      nowIso: '2026-11-28T10:03:00.000Z',
    })

    expect(replied.messages.map((message) => message.body)).toStrictEqual([
      'Confirm scope.',
      'Answer',
    ])
  })

  it('adds the reply of a person to a resolved thread', () => {
    const epic = newEpic()
    const thread = resolvedCommentOnThePrd(epic)

    const replied = epic.replyToCommentThread({
      threadId: thread.id,
      author: 'human',
      body: 'One more thing.',
      nowIso: '2026-11-28T10:04:00.000Z',
    })

    expect(replied.messages.map((message) => message.body)).toStrictEqual([
      'Confirm scope.',
      'One more thing.',
    ])
  })

  it('throws CommentThreadResolvedError when the agent replies to a resolved thread', () => {
    const epic = newEpic()
    const thread = resolvedCommentOnThePrd(epic)

    expect(() =>
      epic.replyToCommentThread({
        threadId: thread.id,
        author: 'agent',
        body: 'Answer',
        nowIso: '2026-11-28T10:04:00.000Z',
      }),
    ).toThrow(CommentThreadResolvedError)
  })

  it('throws CommentThreadNotFoundError for a reply to a thread it does not have', () => {
    expect(() =>
      newEpic().replyToCommentThread({
        threadId: 'missing',
        author: 'human',
        body: 'Hi',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(CommentThreadNotFoundError)
  })
})

describe('Epic.resolveCommentThread', () => {
  it('marks an open thread as resolved', () => {
    const epic = newEpic()
    const thread = commentOnThePrd(epic)

    const resolved = epic.resolveCommentThread({
      threadId: thread.id,
      nowIso: '2026-11-28T10:03:00.000Z',
    })

    expect(resolved.status).toBe('resolved')
  })

  it('throws CommentThreadNotFoundError for a thread it does not have', () => {
    expect(() =>
      newEpic().resolveCommentThread({
        threadId: 'missing',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(CommentThreadNotFoundError)
  })
})

describe('Epic.reopenCommentThread', () => {
  it('marks a resolved thread as open', () => {
    const epic = newEpic()
    const thread = resolvedCommentOnThePrd(epic)

    const reopened = epic.reopenCommentThread({
      threadId: thread.id,
      nowIso: '2026-11-28T10:04:00.000Z',
    })

    expect(reopened.status).toBe('open')
  })

  it('throws CommentThreadNotFoundError for a thread it does not have', () => {
    expect(() =>
      newEpic().reopenCommentThread({ threadId: 'missing', nowIso: '2026-11-28T10:01:00.000Z' }),
    ).toThrow(CommentThreadNotFoundError)
  })
})
