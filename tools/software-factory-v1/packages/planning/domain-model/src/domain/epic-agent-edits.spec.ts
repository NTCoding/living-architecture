import { describe, expect, it } from 'vitest'
import { Epic } from '../index'

function newEpic(): Epic {
  return Epic.createNew({
    slug: 'waiting-on-me-queue',
    code: 'EP-18',
    title: 'Waiting On Me Queue',
    summary: 'A queue that names the one epic waiting on the maintainer.',
    nowIso: '2026-11-30T09:00:00.000Z',
  })
}

describe('Epic agent edits', () => {
  it('links the proposal it made to the thread that carries it', () => {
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

  it('carries no thread when the change the agent made left no comment', () => {
    const edit = newEpic().recordAgentEdit({
      docType: 'problem-definition',
      kind: 'applied',
      summary: 'Wrote the problem definition from your answers.',
      nowIso: '2026-11-30T09:11:00.000Z',
    })

    expect(edit.threadId).toBeUndefined()
    expect(edit.acknowledged).toBe(false)
  })
})
