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

function epicWithoutProblemDefinition(): Epic {
  const epic = newEpic()
  return Epic.rehydrate({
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
}

interface ApprovedProblemDefinition {
  readonly epic: Epic
  readonly drafted: PlanningDocumentSnapshot
}

function approvedProblemDefinition(): ApprovedProblemDefinition {
  const epic = newEpic()
  const { document } = epic.writeDocument({
    docType: 'problem-definition',
    markdown: '# Problem Definition\n\n## Who\n\nMaintainers.\n',
    expectedRevision: documentOf(epic, 'problem-definition').revision,
    status: 'draft',
    nowIso: '2026-11-28T10:02:00.000Z',
  })
  epic.approveDraft({ readRevision: document.revision, nowIso: '2026-11-28T10:05:00.000Z' })
  return { epic, drafted: document }
}

function writeALateDraft(epic: Epic, drafted: PlanningDocumentSnapshot): void {
  epic.writeDocument({
    docType: 'problem-definition',
    markdown: '# Problem Definition\n\n## Who\n\nMaintainers, later.\n',
    expectedRevision: drafted.revision,
    status: 'draft',
    nowIso: '2026-11-28T10:06:00.000Z',
  })
}

interface ProblemDefinitionChangedAfterItWasRead {
  readonly epic: Epic
  readonly readRevision: string
}

function problemDefinitionChangedAfterItWasRead(): ProblemDefinitionChangedAfterItWasRead {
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
  return { epic, readRevision: read.revision }
}

describe('Epic.createNew', () => {
  it('creates an epic that waits for the questionnaire of the agent', () => {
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
})

describe('Epic.approveDraft', () => {
  it('marks the document of the stage as approved', () => {
    const epic = newEpic()
    epic.writeDocument({
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\nWho: maintainers running two repositories.\n',
      expectedRevision: documentOf(epic, 'problem-definition').revision,
      status: 'draft',
      nowIso: '2026-11-28T10:02:00.000Z',
    })
    epic.approveDraft({
      readRevision: documentOf(epic, 'problem-definition').revision,
      nowIso: '2026-11-28T10:05:00.000Z',
    })

    expect(documentOf(epic, 'problem-definition').status).toBe('approved')
  })

  it('throws an error with the stage whose document does not exist yet', () => {
    expect(() =>
      epicWithoutProblemDefinition().approveDraft({ nowIso: '2026-11-28T10:05:00.000Z' }),
    ).toThrow("Cannot approve the draft of stage 'problem-definition' before its drafting phase.")
  })

  it('leaves the epic at its stage when the approval fails', () => {
    const epic = epicWithoutProblemDefinition()

    expect(() => epic.approveDraft({ nowIso: '2026-11-28T10:05:00.000Z' })).toThrow(
      InvalidStageTransitionError,
    )

    expect(epic.toSnapshot().stage).toBe('problem-definition')
  })

  it('throws DocumentChangedSinceReadError when the document changed after the person read it', () => {
    const { epic, readRevision } = problemDefinitionChangedAfterItWasRead()

    expect(() => epic.approveDraft({ readRevision, nowIso: '2026-11-28T10:05:00.000Z' })).toThrow(
      DocumentChangedSinceReadError,
    )
  })

  it('leaves a document that changed after the person read it a draft', () => {
    const { epic, readRevision } = problemDefinitionChangedAfterItWasRead()

    expect(() => epic.approveDraft({ readRevision, nowIso: '2026-11-28T10:05:00.000Z' })).toThrow(
      DocumentChangedSinceReadError,
    )

    expect(documentOf(epic, 'problem-definition').status).toBe('draft')
  })

  it('throws InvalidStageTransitionError for a shipped epic', () => {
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

describe('Epic.writeDocument', () => {
  it('throws DocumentNotDraftableError for a draft that arrives after the approval', () => {
    const { epic, drafted } = approvedProblemDefinition()

    expect(() => writeALateDraft(epic, drafted)).toThrow(DocumentNotDraftableError)
  })

  it('keeps the approved document when a draft arrives after the approval', () => {
    const { epic, drafted } = approvedProblemDefinition()

    expect(() => writeALateDraft(epic, drafted)).toThrow(DocumentNotDraftableError)

    const stored = documentOf(epic, 'problem-definition')
    expect(stored.status).toBe('approved')
    expect(stored.markdown).toBe(drafted.markdown)
  })
})
