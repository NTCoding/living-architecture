import { describe, expect, it } from 'vitest'
import { AgentEditNoticeNotFoundError, Epic, PlanningDocumentNotFoundError } from '../index'

function newEpic(): Epic {
  return Epic.createNew({
    slug: 'waiting-on-me-queue',
    code: 'EP-18',
    title: 'Waiting On Me Queue',
    summary: 'A queue that names the one epic waiting on the maintainer.',
    nowIso: '2026-11-30T09:00:00.000Z',
  })
}

describe('Epic.recordAgentEdit', () => {
  it('links a proposal of the agent to the comment thread it was made in', () => {
    const epic = newEpic()
    const thread = epic.addCommentThread({
      docType: 'problem-definition',
      anchor: { quote: 'forty questions', prefix: '', suffix: '', headingPath: 'Who' },
      body: 'I can say that sentence in two shorter ones instead.',
      author: 'agent',
      nowIso: '2026-11-30T09:10:00.000Z',
    })

    const proposed = epic.recordAgentEdit({
      docType: 'problem-definition',
      kind: 'proposed',
      summary: 'Proposed two other wordings for the first answer.',
      threadId: thread.id,
      nowIso: '2026-11-30T09:11:00.000Z',
    })

    expect(proposed).toStrictEqual({
      id: 'E-01',
      epicSlug: 'waiting-on-me-queue',
      docType: 'problem-definition',
      kind: 'proposed',
      summary: 'Proposed two other wordings for the first answer.',
      threadId: thread.id,
      createdAt: '2026-11-30T09:11:00.000Z',
      acknowledged: false,
    })
  })

  it('links an agent edit that left no comment to no thread', () => {
    const edit = newEpic().recordAgentEdit({
      docType: 'problem-definition',
      kind: 'applied',
      summary: 'Wrote the problem definition from your answers.',
      nowIso: '2026-11-30T09:11:00.000Z',
    })

    expect(edit.threadId).toBeUndefined()
  })

  it('records an agent edit as not yet acknowledged', () => {
    const edit = newEpic().recordAgentEdit({
      docType: 'problem-definition',
      kind: 'applied',
      summary: 'Wrote the problem definition from your answers.',
      nowIso: '2026-11-30T09:11:00.000Z',
    })

    expect(edit.acknowledged).toBe(false)
  })

  it('throws PlanningDocumentNotFoundError for an edit of a document it does not have', () => {
    const epic = Epic.rehydrate({
      epic: newEpic().toSnapshot(),
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(() =>
      epic.recordAgentEdit({
        docType: 'prd',
        kind: 'applied',
        summary: 'Edit',
        nowIso: '2026-11-30T09:11:00.000Z',
      }),
    ).toThrow(PlanningDocumentNotFoundError)
  })
})

describe('Epic.acknowledgeAgentEdit', () => {
  it('marks only the agent edit it is asked for as acknowledged', () => {
    const epic = newEpic()
    const edit = epic.recordAgentEdit({
      docType: 'prd',
      kind: 'applied',
      summary: 'Synced section',
      nowIso: '2026-11-30T09:11:00.000Z',
    })
    epic.recordAgentEdit({
      docType: 'prd',
      kind: 'proposed',
      summary: 'Second notice',
      noticeId: 'E-SECOND',
      nowIso: '2026-11-30T09:12:00.000Z',
    })

    const acknowledged = epic.acknowledgeAgentEdit({ noticeId: edit.id })

    expect(acknowledged.acknowledged).toBe(true)
    expect(epic.toAgentEditSnapshots().map((notice) => notice.acknowledged)).toStrictEqual([
      true,
      false,
    ])
  })

  it('throws AgentEditNoticeNotFoundError for an edit it does not have', () => {
    expect(() => newEpic().acknowledgeAgentEdit({ noticeId: 'missing' })).toThrow(
      AgentEditNoticeNotFoundError,
    )
  })
})

describe('Epic.rehydrate', () => {
  it('has the agent edits of the snapshots', () => {
    const epic = newEpic()
    epic.recordAgentEdit({
      docType: 'prd',
      kind: 'applied',
      summary: 'Seeded notice',
      nowIso: '2026-11-30T09:11:00.000Z',
    })

    const rehydrated = Epic.rehydrate({
      epic: epic.toSnapshot(),
      documents: epic.toDocumentSnapshots(),
      threads: [],
      agentEdits: epic.toAgentEditSnapshots(),
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(rehydrated.toAgentEditSnapshots()).toHaveLength(1)
    expect(rehydrated.toAgentEditSnapshots()).toStrictEqual(epic.toAgentEditSnapshots())
  })
})
