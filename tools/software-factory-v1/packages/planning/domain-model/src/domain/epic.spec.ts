import { describe, expect, it } from 'vitest'
import { Epic, InvalidStageTransitionError, PlanningDocument } from '../index'

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

describe('Epic', () => {
  it('initializes six draft documents on creation', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(epic.toDocumentSnapshots()).toHaveLength(6)
  })

  it('updates epic stage when transitioning to an allowed next planning stage', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    epic.transitionTo('solution-exploration', '2026-11-28T10:05:00.000Z')

    expect(epic.toSnapshot().stage).toBe('solution-exploration')
  })

  it('throws InvalidStageTransitionError when transitioning to the current stage', () => {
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
  })

  it('throws InvalidStageTransitionError when skipping planning stages', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() => epic.transitionTo('architecture', '2026-11-28T10:01:00.000Z')).toThrow(
      'Cannot skip planning stages',
    )
  })

  it('refuses shipping before reaching planning-complete', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() => epic.ship('2026-11-28T10:01:00.000Z')).toThrow('Cannot ship epic')
  })

  it('refuses approveDraft once already at planning-complete', () => {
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
      loadedRevision: 'rev-1',
    })

    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:01:00.000Z' })).toThrow(
      'already at final stage',
    )
  })

  it('ships a completed epic barring further transitions or approvals', () => {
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
      loadedRevision: 'rev-1',
    })

    epic.ship('2026-11-28T10:02:00.000Z')
    expect(epic.toSnapshot().archiveState).toBe('shipped')
    expect(() => epic.transitionTo('prd', '2026-11-28T10:03:00.000Z')).toThrow(
      'Cannot transition a shipped epic',
    )
    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:03:00.000Z' })).toThrow(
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
      loadedRevision: 'rev-1',
    })

    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:01:00.000Z' })).toThrow(
      "Cannot approve stage 'problem-definition' while 1 comment thread(s) are open.",
    )
    expect(epic.toSnapshot().stage).toBe('problem-definition')
  })

  it('tracks pending document revisions across sequential writes', () => {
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
    epic.writeDocument({
      docType: 'prd',
      markdown: 'Enable collaborative review inside workspace now.',
      expectedRevision: firstWrite.document.revision,
      nowIso: '2026-11-28T10:03:00.000Z',
    })

    expect(epic.pendingDocumentRevisions().get('prd')).toBe(initialRev)
  })
})
