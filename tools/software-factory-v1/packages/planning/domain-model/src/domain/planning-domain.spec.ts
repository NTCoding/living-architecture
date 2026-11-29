import { describe, expect, it } from 'vitest'
import {
  AgentEditNotice,
  AgentEditNoticeNotFoundError,
  CommentThread,
  CommentThreadNotFoundError,
  DocumentRevisionConflictError,
  DuplicateEpicError,
  Epic,
  EpicNotFoundError,
  InvalidStageTransitionError,
  PlanningDocument,
  PlanningDocumentNotFoundError,
} from '../index'

describe('Epic aggregate', () => {
  it('creates an active epic and advances through planning stages', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    const nextStage = epic.approveCurrentStage('2026-11-28T10:05:00.000Z')
    epic.transitionTo('problem-definition', '2026-11-28T10:06:00.000Z')

    expect(nextStage).toBe('solution-exploration')
    expect(epic.toSnapshot().stage).toBe('problem-definition')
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
    expect(() => epic.transitionTo('prd-approval', '2026-11-28T10:01:00.000Z')).toThrow(
      'Cannot skip planning stages',
    )
    expect(() => epic.ship('2026-11-28T10:01:00.000Z')).toThrow('Cannot ship epic')
  })

  it('ships a completed epic and blocks further transitions', () => {
    const epic = Epic.fromSnapshot({
      slug: 'connection-detection',
      code: 'EP-12',
      title: 'Connection Detection',
      summary: 'Done.',
      stage: 'planning-complete',
      archiveState: 'active',
      githubIssueNumbers: [10],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })

    expect(() => epic.approveCurrentStage('2026-11-28T10:01:00.000Z')).toThrow(
      'already at final stage',
    )
    epic.ship('2026-11-28T10:02:00.000Z')
    expect(epic.toSnapshot().archiveState).toBe('shipped')
    expect(() => epic.transitionTo('prd-drafting', '2026-11-28T10:03:00.000Z')).toThrow(
      'Cannot transition a shipped epic',
    )
    expect(() => epic.approveCurrentStage('2026-11-28T10:03:00.000Z')).toThrow(
      'Cannot advance a shipped epic',
    )
  })
})

describe('PlanningDocument, CommentThread, AgentEditNotice, and errors', () => {
  it('enforces optimistic revision concurrency on PlanningDocument', () => {
    const doc = PlanningDocument.fromMarkdown({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Initial',
      status: 'draft',
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
    const loaded = PlanningDocument.fromSnapshot(doc.toSnapshot())
    const updated = loaded.writeNextRevision({
      markdown: '# Updated',
      expectedRevision: loaded.toSnapshot().revision,
      status: 'in-review',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })
    const keptStatus = updated.writeNextRevision({
      markdown: '# Updated Again',
      expectedRevision: updated.toSnapshot().revision,
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(keptStatus.toSnapshot().status).toBe('in-review')
    expect(() =>
      keptStatus.writeNextRevision({
        markdown: '# Stale',
        expectedRevision: loaded.toSnapshot().revision,
        updatedAt: '2026-11-28T10:07:00.000Z',
      }),
    ).toThrow(DocumentRevisionConflictError)
  })

  it('replies, resolves, reopens, and preserves anchor context when detached', () => {
    const thread = CommentThread.fromNewThread({
      id: 't-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'frosted glass panels',
        prefix: 'paired with ',
        suffix: ' and flow topology',
        headingPath: '2. Product Decision',
      },
      messageId: 'm-01',
      author: 'human',
      body: 'Looks sharp.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const replied = thread.reply({
      messageId: 'm-02',
      author: 'agent',
      body: 'Updated spec.',
      nowIso: '2026-11-28T10:01:00.000Z',
    })
    const resolved = replied.resolve('2026-11-28T10:02:00.000Z')
    const reopened = resolved.reopen('2026-11-28T10:03:00.000Z')
    const stillAttached = reopened.reconcileWithMarkdown(
      'paired with frosted glass panels and flow topology',
      '2026-11-28T10:04:00.000Z',
    )
    const detached = stillAttached.reconcileWithMarkdown(
      '# Completely rewritten markdown',
      '2026-11-28T10:05:00.000Z',
    )
    const reattached = CommentThread.fromSnapshot(detached.toSnapshot()).reconcileWithMarkdown(
      'Restored frosted glass panels here.',
      '2026-11-28T10:06:00.000Z',
    )

    expect(detached.toSnapshot().anchorState).toBe('detached')
    expect(detached.toSnapshot().anchor.quote).toBe('frosted glass panels')
    expect(detached.toSnapshot().anchor.headingPath).toBe('2. Product Decision')
    expect(reattached.toSnapshot().anchorState).toBe('attached')
  })

  it('acknowledges AgentEditNotice idempotently', () => {
    const notice = AgentEditNotice.fromNewNotice({
      id: 'e-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary: 'Locked in 5px corners.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    const acked = AgentEditNotice.fromSnapshot(notice.toSnapshot()).acknowledge()
    const ackedAgain = acked.acknowledge()

    expect(ackedAgain.toSnapshot().acknowledged).toBe(true)
  })

  it('constructs named planning domain errors', () => {
    expect(new EpicNotFoundError('x').name).toBe('EpicNotFoundError')
    expect(new DuplicateEpicError('x').name).toBe('DuplicateEpicError')
    expect(new PlanningDocumentNotFoundError('x', 'prd').name).toBe('PlanningDocumentNotFoundError')
    expect(new CommentThreadNotFoundError('t').name).toBe('CommentThreadNotFoundError')
  })

  it('constructs AgentEditNoticeNotFoundError with descriptive message', () => {
    const error = new AgentEditNoticeNotFoundError('e')
    expect(error.name).toBe('AgentEditNoticeNotFoundError')
    expect(error.message).toContain("'e'")
  })
})
