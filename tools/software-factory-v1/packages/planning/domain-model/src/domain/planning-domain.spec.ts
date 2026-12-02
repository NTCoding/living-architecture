import { describe, expect, it } from 'vitest'
import {
  AgentEditNotice,
  AgentEditNoticeNotFoundError,
  CommentThread,
  CommentThreadNotFoundError,
  DocumentRevisionConflictError,
  Epic,
  InvalidStageTransitionError,
  PlanningDocument,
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
    throw new RangeError(`Missing test fixture: ${label}`)
  }
  return value
}

describe('Epic aggregate', () => {
  it('creates an active epic with six draft docs and moves its stage', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    epic.transitionTo('solution-exploration', '2026-11-28T10:05:00.000Z')

    expect(epic.toSnapshot().stage).toBe('solution-exploration')
    expect(epic.toDocumentSnapshots()).toHaveLength(6)
  })

  it('rejects stage skips, same-stage transitions, and shipping before completion', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() => epic.transitionTo('problem-definition', '2026-11-28T10:01:00.000Z')).toThrow(
      InvalidStageTransitionError,
    )
    expect(() => epic.transitionTo('architecture', '2026-11-28T10:01:00.000Z')).toThrow(
      'Cannot skip planning stages',
    )
    expect(() => epic.ship('2026-11-28T10:01:00.000Z')).toThrow('Cannot ship epic')
  })

  it('ships a completed epic and blocks further transitions', () => {
    const epic = Epic.rehydrate({
      epic: {
        slug: 'connection-detection',
        code: 'EP-12',
        title: 'Connection Detection',
        summary: 'Done.',
        stage: 'planning-complete',
        archiveState: 'active',
        githubIssueNumbers: [10],
        updatedAt: '2026-11-28T10:00:00.000Z',
      },
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
    })

    expect(() => epic.approveDraft('2026-11-28T10:01:00.000Z')).toThrow('already at final stage')
    epic.ship('2026-11-28T10:02:00.000Z')
    expect(epic.toSnapshot().archiveState).toBe('shipped')
    expect(() => epic.transitionTo('prd', '2026-11-28T10:03:00.000Z')).toThrow(
      'Cannot transition a shipped epic',
    )
    expect(() => epic.approveDraft('2026-11-28T10:03:00.000Z')).toThrow(
      'Cannot advance a shipped epic',
    )
  })

  it('refuses to approve a stage while a comment thread is open', () => {
    const epic = Epic.rehydrate({
      epic: {
        slug: 'software-factory-ux',
        code: 'EP-15',
        title: 'Software Factory UX',
        summary: 'Collaborative workspace.',
        stage: 'problem-definition',
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: '2026-11-28T10:00:00.000Z',
      },
      documents: [
        PlanningDocument.fromMarkdown({
          epicSlug: 'software-factory-ux',
          docType: 'problem-definition',
          markdown: '# Problem Definition\n\nsix epics\n',
          status: 'draft',
          updatedAt: '2026-11-28T09:00:00.000Z',
        }).toSnapshot(),
      ],
      threads: [
        {
          id: 'T-01',
          epicSlug: 'software-factory-ux',
          docType: 'problem-definition',
          anchor: {
            quote: 'six epics',
            prefix: '',
            suffix: '',
            headingPath: '## Problem',
          },
          anchorState: 'attached',
          status: 'open',
          messages: [
            {
              id: 'm-1',
              author: 'human',
              body: 'Say which epics.',
              createdAt: '2026-11-28T09:00:00.000Z',
            },
          ],
          createdAt: '2026-11-28T09:00:00.000Z',
          updatedAt: '2026-11-28T09:00:00.000Z',
        },
      ],
      agentEdits: [],
      questions: [],
      agentRequests: [],
    })

    expect(() => epic.approveDraft('2026-11-28T10:01:00.000Z')).toThrow(
      "Cannot approve stage 'problem-definition' while 1 comment thread(s) are open.",
    )
    expect(epic.toSnapshot().stage).toBe('problem-definition')
  })

  it('writes documents with optimistic revision tracking and reconciles inline threads', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const prdInitial = epic.toDocumentSnapshots().find((doc) => doc.docType === 'prd')
    const initialRev = must(prdInitial, 'prd snapshot').revision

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
    })

    expect(thirdWrite.detachedThreadIds).toStrictEqual([thread.id])
    expect(epic.pendingDocumentRevisions().get('prd')).toBe(initialRev)
    expect(rehydrated.toThreadSnapshots()).toHaveLength(2)
    expect(rehydrated.toAgentEditSnapshots()).toHaveLength(1)
  })

  it('manages threads and agent edits and throws explicit domain errors when targets are absent', () => {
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
    expect(() =>
      epic.replyToCommentThread({
        threadId: 'missing',
        author: 'human',
        body: 'Hi',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(CommentThreadNotFoundError)
  })

  it('replies, resolves, reopens, records and acknowledges edits cleanly', () => {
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

    expect(replied.messages).toHaveLength(2)
    expect(resolved.status).toBe('resolved')
    expect(reopened.status).toBe('open')
    expect(acked.acknowledged).toBe(true)
  })

  it('throws domain errors on missing thread resolve/reopen or missing notice acknowledge', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() =>
      epic.resolveCommentThread({ threadId: 'missing', nowIso: '2026-11-28T10:01:00.000Z' }),
    ).toThrow(CommentThreadNotFoundError)
    expect(() =>
      epic.reopenCommentThread({ threadId: 'missing', nowIso: '2026-11-28T10:01:00.000Z' }),
    ).toThrow(CommentThreadNotFoundError)
    expect(() => epic.acknowledgeAgentEdit({ noticeId: 'missing' })).toThrow(
      AgentEditNoticeNotFoundError,
    )
  })
})

describe('Planning value objects and errors', () => {
  it('enforces optimistic revision concurrency on PlanningDocument', () => {
    const doc = PlanningDocument.fromMarkdown({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Initial',
      status: 'draft',
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
    const updated = doc.writeNextRevision({
      markdown: '# Updated',
      expectedRevision: doc.toSnapshot().revision,
      status: 'approved',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })
    const keptStatus = updated.writeNextRevision({
      markdown: '# Updated Again',
      expectedRevision: updated.toSnapshot().revision,
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(keptStatus.toSnapshot().status).toBe('approved')
    expect(() =>
      updated.writeNextRevision({
        markdown: '# Conflict',
        expectedRevision: 'stale-revision',
        updatedAt: '2026-11-28T10:07:00.000Z',
      }),
    ).toThrow(DocumentRevisionConflictError)
  })

  it('tracks CommentThread lifecycle and AgentEditNotice acknowledgements', () => {
    const thread = CommentThread.fromNewThread({
      id: 'T-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: ANCHOR,
      messageId: 'm-1',
      author: 'human',
      body: 'Clarify',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const detached = thread.reconcileWithMarkdown('unrelated text', '2026-11-28T10:01:00.000Z')
    const unchangedDetached = detached.reconcileWithMarkdown(
      'still unrelated',
      '2026-11-28T10:02:00.000Z',
    )
    const notice = AgentEditNotice.fromNewNotice({
      id: 'E-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary: 'Updated section',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(unchangedDetached).toBe(detached)
    expect(notice.acknowledge().acknowledge().toSnapshot().acknowledged).toBe(true)
  })
})
