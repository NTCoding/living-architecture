import { describe, expect, it } from 'vitest'
import type {
  PlanningDocumentSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import {
  DocumentChangedSinceReadError,
  DocumentNotDraftableError,
  Epic,
  InvalidStageTransitionError,
  PlanningDocument,
  PlanningProgress,
} from '../index'

class MissingDocumentError extends Error {
  constructor(docType: string) {
    super(`A new epic should hold a ${docType} document.`)
    this.name = 'MissingDocumentError'
  }
}

function documentOf(epic: Epic, docType: PlanningDocumentType): PlanningDocumentSnapshot {
  const document = epic.toDocumentSnapshots().find((candidate) => candidate.docType === docType)
  if (document === undefined) {
    throw new MissingDocumentError(docType)
  }
  return document
}

function newEpic(): Epic {
  return Epic.createNew({
    slug: 'software-factory-ux',
    code: 'EP-15',
    title: 'Software Factory UX',
    summary: 'Collaborative workspace.',
    nowIso: '2026-11-28T10:00:00.000Z',
  })
}

describe('Epic draft approval', () => {
  it('opens a new epic on the agent preparing its questionnaire', () => {
    const epic = newEpic()

    const phase = PlanningProgress.fromSnapshots({
      stage: epic.toSnapshot().stage,
      documents: epic.toDocumentSnapshots(),
      questions: [],
    }).phase()

    expect(phase).toStrictEqual({
      status: 'preparing',
      preparation: 'questionnaire',
      waitingOn: 'agent',
    })
  })

  it('approves the document of the stage along with the draft', () => {
    const epic = newEpic()
    const unwritten = documentOf(epic, 'problem-definition')

    expect(unwritten.status).toBe('missing')

    epic.writeDocument({
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\nWho: maintainers running two repositories.\n',
      expectedRevision: unwritten.revision,
      status: 'draft',
      nowIso: '2026-11-28T10:02:00.000Z',
    })
    epic.approveDraft({
      readRevision: documentOf(epic, 'problem-definition').revision,
      nowIso: '2026-11-28T10:05:00.000Z',
    })

    const problemDefinition = epic
      .toDocumentSnapshots()
      .find((document) => document.docType === 'problem-definition')

    expect(problemDefinition?.status).toBe('approved')
  })

  it('refuses to approve a draft that the preparing phase has not reached', () => {
    const epic = newEpic()
    const withoutProblemDefinition = Epic.rehydrate({
      epic: epic.toSnapshot(),
      documents: epic
        .toDocumentSnapshots()
        .filter((document) => document.docType !== 'problem-definition'),
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(() =>
      withoutProblemDefinition.approveDraft({ nowIso: '2026-11-28T10:05:00.000Z' }),
    ).toThrow("Cannot approve the draft of stage 'problem-definition' before its drafting phase.")
    expect(withoutProblemDefinition.toSnapshot().stage).toBe('problem-definition')
  })

  it('refuses a draft the agent finished writing after the stage was approved', () => {
    const epic = newEpic()
    const drafted = epic.writeDocument({
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\n## Who\n\nMaintainers.\n',
      expectedRevision: documentOf(epic, 'problem-definition').revision,
      status: 'draft',
      nowIso: '2026-11-28T10:02:00.000Z',
    })
    epic.approveDraft({
      readRevision: drafted.document.revision,
      nowIso: '2026-11-28T10:05:00.000Z',
    })

    expect(() =>
      epic.writeDocument({
        docType: 'problem-definition',
        markdown: '# Problem Definition\n\n## Who\n\nMaintainers, later.\n',
        expectedRevision: drafted.document.revision,
        status: 'draft',
        nowIso: '2026-11-28T10:06:00.000Z',
      }),
    ).toThrow(DocumentNotDraftableError)
    expect(documentOf(epic, 'problem-definition').status).toBe('approved')
    expect(documentOf(epic, 'problem-definition').markdown).toBe(drafted.document.markdown)
  })

  it('refuses to approve a document that changed after the person read it', () => {
    const epic = newEpic()
    const read = epic.writeDocument({
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\nThe text the person read.\n',
      expectedRevision: documentOf(epic, 'problem-definition').revision,
      status: 'draft',
      nowIso: '2026-11-28T10:02:00.000Z',
    }).document
    epic.writeDocument({
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\nText the person never saw.\n',
      expectedRevision: read.revision,
      nowIso: '2026-11-28T10:04:00.000Z',
    })

    expect(() =>
      epic.approveDraft({ readRevision: read.revision, nowIso: '2026-11-28T10:05:00.000Z' }),
    ).toThrow(DocumentChangedSinceReadError)
    expect(epic.toSnapshot().stage).toBe('problem-definition')
    expect(documentOf(epic, 'problem-definition').status).toBe('draft')
  })

  it('refuses to approve a shipped epic', () => {
    const epic = Epic.rehydrate({
      epic: {
        slug: 'connection-detection',
        code: 'EP-12',
        title: 'Connection Detection',
        summary: 'Done.',
        stage: 'delivery-planning',
        archiveState: 'shipped',
        githubIssueNumbers: [10],
        updatedAt: '2026-11-28T10:00:00.000Z',
      },
      documents: [
        PlanningDocument.fromMarkdown({
          epicSlug: 'connection-detection',
          docType: 'delivery',
          markdown: '# Delivery Plan\n',
          status: 'draft',
          updatedAt: '2026-11-28T10:00:00.000Z',
        }).toSnapshot(),
      ],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:05:00.000Z' })).toThrow(
      InvalidStageTransitionError,
    )
    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:05:00.000Z' })).toThrow(
      'Cannot advance a shipped epic.',
    )
  })
})
