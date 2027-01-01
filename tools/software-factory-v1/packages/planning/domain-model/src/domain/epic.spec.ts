import { describe, expect, it } from 'vitest'
import { Epic, InvalidStageTransitionError, PlanningDocument } from '../index'

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

function epicWithCompletePlanning(): Epic {
  return Epic.rehydrate({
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
}

function epicWithOpenComments(ids: readonly string[]): Epic {
  return Epic.rehydrate({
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
    threads: ids.map((id) => ({
      id,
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
    })),
    agentEdits: [],
    questions: [],
    agentRequests: [],
    loadedRevision: 'rev-1',
  })
}

describe('Epic.createNew', () => {
  it('creates the six planning documents', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(epic.toDocumentSnapshots().map((document) => document.docType)).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery',
    ])
  })
})

describe('Epic.expectedRevision', () => {
  it('returns the revision that the epic was loaded with', () => {
    expect(epicWithCompletePlanning().expectedRevision()).toBe('rev-1')
  })
})

describe('Epic.ship', () => {
  it('archives an epic with a complete plan as shipped', () => {
    const epic = epicWithCompletePlanning()

    epic.ship('2026-11-28T10:02:00.000Z')

    expect(epic.toSnapshot().archiveState).toBe('shipped')
  })

  it('throws InvalidStageTransitionError before the epic is at planning-complete', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(() => epic.ship('2026-11-28T10:01:00.000Z')).toThrow(
      new InvalidStageTransitionError(
        "Cannot ship epic 'software-factory-ux' while in stage 'problem-definition'.",
      ),
    )
  })
})

describe('Epic.approveDraft', () => {
  it('throws InvalidStageTransitionError when the epic is at planning-complete', () => {
    expect(() =>
      epicWithCompletePlanning().approveDraft({ nowIso: '2026-11-28T10:01:00.000Z' }),
    ).toThrow(
      new InvalidStageTransitionError("Epic is already at final stage 'planning-complete'."),
    )
  })

  it('throws InvalidStageTransitionError when the epic is shipped', () => {
    const epic = epicWithCompletePlanning()
    epic.ship('2026-11-28T10:02:00.000Z')

    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:03:00.000Z' })).toThrow(
      new InvalidStageTransitionError('Cannot advance a shipped epic.'),
    )
  })

  it.each([
    { ids: ['T-01'], reason: 'There is 1 open comment. Resolve it before you approve.' },
    {
      ids: ['T-01', 'T-02'],
      reason: 'There are 2 open comments. Resolve them before you approve.',
    },
  ])('throws InvalidStageTransitionError while $ids are open', ({ ids, reason }) => {
    const epic = epicWithOpenComments(ids)

    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:01:00.000Z' })).toThrow(
      new InvalidStageTransitionError(reason),
    )
  })
})

describe('Epic.pendingDocumentRevisions', () => {
  it('has the revision from before the first of two writes', () => {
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
