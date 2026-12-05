import { describe, expect, it } from 'vitest'
import {
  AgentEditNotice,
  AgentEditNoticeNotFoundError,
  CommentThreadNotFoundError,
  Epic,
  PlanningDocumentNotFoundError,
} from '../index'

const ANCHOR = {
  quote: 'collaborative review',
  prefix: 'Enable ',
  suffix: ' inside workspace.',
  headingPath: '## Product Decision',
} as const

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

describe('Epic', () => {
  it('detaches inline comment threads when rewritten markdown removes the anchor quote', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const initialRev = must(
      epic.toDocumentSnapshots().find((doc) => doc.docType === 'prd'),
      'prd snapshot',
    ).revision

    const firstWrite = epic.writeDocument({
      docType: 'prd',
      markdown: 'Enable collaborative review inside workspace.',
      expectedRevision: initialRev,
      status: 'draft',
      nowIso: '2026-11-28T10:01:00.000Z',
    })
    const thread = epic.addCommentThread({
      docType: 'prd',
      anchor: ANCHOR,
      body: 'Confirm scope.',
      author: 'human',
      nowIso: '2026-11-28T10:02:00.000Z',
    })
    epic.addCommentThread({
      docType: 'architecture',
      anchor: ANCHOR,
      body: 'Separate doc thread.',
      author: 'human',
      threadId: 'T-CUSTOM',
      messageId: 'm-custom',
      nowIso: '2026-11-28T10:02:30.000Z',
    })
    const secondWrite = epic.writeDocument({
      docType: 'prd',
      markdown: 'Enable collaborative review inside workspace now.',
      expectedRevision: firstWrite.document.revision,
      nowIso: '2026-11-28T10:03:00.000Z',
    })
    const thirdWrite = epic.writeDocument({
      docType: 'prd',
      markdown: 'Completely rewritten text.',
      expectedRevision: secondWrite.document.revision,
      nowIso: '2026-11-28T10:04:00.000Z',
    })
    const rehydrated = Epic.rehydrate({
      epic: epic.toSnapshot(),
      documents: epic.toDocumentSnapshots(),
      threads: epic.toThreadSnapshots(),
      agentEdits: [
        ...epic.toAgentEditSnapshots(),
        AgentEditNotice.fromNewNotice({
          id: 'E-01',
          epicSlug: 'software-factory-ux',
          docType: 'prd',
          kind: 'applied',
          summary: 'Seeded notice',
          nowIso: '2026-11-28T10:00:00.000Z',
        }).toSnapshot(),
      ],
      questions: epic.toQuestionSnapshots(),
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(thirdWrite.detachedThreadIds).toStrictEqual([thread.id])
    expect(rehydrated.toThreadSnapshots()).toHaveLength(2)
    expect(rehydrated.toAgentEditSnapshots()).toHaveLength(1)
  })

  it('throws PlanningDocumentNotFoundError when mutating a missing document', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const emptyEpic = Epic.rehydrate({
      epic: epic.toSnapshot(),
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(() =>
      emptyEpic.writeDocument({
        docType: 'prd',
        markdown: '# X',
        expectedRevision: 'rev',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(PlanningDocumentNotFoundError)
    expect(() =>
      emptyEpic.addCommentThread({
        docType: 'prd',
        anchor: ANCHOR,
        body: 'Hi',
        author: 'human',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(PlanningDocumentNotFoundError)
    expect(() =>
      emptyEpic.recordAgentEdit({
        docType: 'prd',
        kind: 'applied',
        summary: 'Edit',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(PlanningDocumentNotFoundError)
  })

  it('throws CommentThreadNotFoundError when mutating an absent thread', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() =>
      epic.replyToCommentThread({
        threadId: 'missing',
        author: 'human',
        body: 'Hi',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(CommentThreadNotFoundError)
    expect(() =>
      epic.resolveCommentThread({ threadId: 'missing', nowIso: '2026-11-28T10:01:00.000Z' }),
    ).toThrow(CommentThreadNotFoundError)
    expect(() =>
      epic.reopenCommentThread({ threadId: 'missing', nowIso: '2026-11-28T10:01:00.000Z' }),
    ).toThrow(CommentThreadNotFoundError)
  })

  it('throws AgentEditNoticeNotFoundError when acknowledging an absent notice', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() => epic.acknowledgeAgentEdit({ noticeId: 'missing' })).toThrow(
      AgentEditNoticeNotFoundError,
    )
  })

  it('transitions comment thread state across reply, resolve, reopen calls', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const thread = epic.addCommentThread({
      docType: 'prd',
      anchor: ANCHOR,
      body: 'Question',
      author: 'human',
      nowIso: '2026-11-28T10:01:00.000Z',
    })
    epic.addCommentThread({
      docType: 'prd',
      anchor: ANCHOR,
      body: 'Second thread',
      author: 'human',
      threadId: 'T-02',
      nowIso: '2026-11-28T10:01:30.000Z',
    })
    const replied = epic.replyToCommentThread({
      threadId: thread.id,
      author: 'agent',
      body: 'Answer',
      nowIso: '2026-11-28T10:02:00.000Z',
    })
    const resolved = epic.resolveCommentThread({
      threadId: thread.id,
      nowIso: '2026-11-28T10:03:00.000Z',
    })
    const reopened = epic.reopenCommentThread({
      threadId: thread.id,
      nowIso: '2026-11-28T10:04:00.000Z',
    })

    expect(replied.messages).toHaveLength(2)
    expect(resolved.status).toBe('resolved')
    expect(reopened.status).toBe('open')
  })

  it('acknowledges recorded agent edit notices on the epic', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const notice = epic.recordAgentEdit({
      docType: 'prd',
      kind: 'applied',
      summary: 'Synced section',
      nowIso: '2026-11-28T10:05:00.000Z',
    })
    epic.recordAgentEdit({
      docType: 'prd',
      kind: 'proposed',
      summary: 'Second notice',
      noticeId: 'E-SECOND',
      nowIso: '2026-11-28T10:05:30.000Z',
    })
    const acked = epic.acknowledgeAgentEdit({ noticeId: notice.id })

    expect(acked.acknowledged).toBe(true)
  })
})
