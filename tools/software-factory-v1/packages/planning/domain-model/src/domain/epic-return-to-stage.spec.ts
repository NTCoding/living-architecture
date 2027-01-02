import type {
  AgentRequestSnapshot,
  ArchiveState,
  DocumentStatus,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { Epic, InvalidStageTransitionError, PlanningDocument } from '../index'

const NOW = '2026-12-31T10:00:00.000Z'

function documentOf(docType: PlanningDocumentType, status: DocumentStatus) {
  return PlanningDocument.fromMarkdown({
    epicSlug: 'role-cache',
    docType,
    markdown: status === 'missing' ? '' : `# ${docType}`,
    status,
    updatedAt: '2026-12-31T09:00:00.000Z',
  }).toSnapshot()
}

function epicAtDogfooding(input: {
  readonly archiveState?: ArchiveState
  readonly agentRequests?: readonly AgentRequestSnapshot[]
}): Epic {
  return Epic.rehydrate({
    epic: {
      slug: 'role-cache',
      code: 'EP-3',
      title: 'Role cache',
      summary: 'Remembers what was checked.',
      stage: 'dogfooding',
      archiveState: input.archiveState ?? 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-12-31T09:00:00.000Z',
    },
    documents: [
      documentOf('problem-definition', 'approved'),
      documentOf('prd', 'approved'),
      documentOf('architecture', 'approved'),
      documentOf('dogfooding', 'missing'),
    ],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: input.agentRequests ?? [],
    loadedRevision: 'rev-1',
  })
}

describe('Epic.returnToStage', () => {
  it('moves the epic back to the stage', () => {
    const epic = epicAtDogfooding({})

    epic.returnToStage({ stage: 'prd', nowIso: NOW })

    expect(epic.toSnapshot().stage).toBe('prd')
  })

  it('makes the approved documents of the stage and of every later stage drafts again', () => {
    const epic = epicAtDogfooding({})

    epic.returnToStage({ stage: 'prd', nowIso: NOW })

    expect(
      epic.toDocumentSnapshots().map((document) => `${document.docType} ${document.status}`),
    ).toStrictEqual([
      'problem-definition approved',
      'prd draft',
      'architecture draft',
      'dogfooding missing',
    ])
  })

  it('removes the requests for the stage work of the stage it left', () => {
    const epic = epicAtDogfooding({
      agentRequests: [
        { job: 'stage-moved', stage: 'dogfooding' },
        { job: 'answers-sent', stage: 'dogfooding' },
        { job: 'comment-raised', stage: 'dogfooding' },
        { job: 'agent-notified', stage: 'dogfooding' },
      ],
    })

    epic.returnToStage({ stage: 'prd', nowIso: NOW })

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([
      { job: 'comment-raised', stage: 'dogfooding' },
      { job: 'agent-notified', stage: 'dogfooding' },
    ])
  })

  it.each(['dogfooding', 'delivery-planning'] as const)(
    'throws InvalidStageTransitionError for the stage %s, which is not an earlier one',
    (stage) => {
      expect(() => epicAtDogfooding({}).returnToStage({ stage, nowIso: NOW })).toThrow(
        InvalidStageTransitionError,
      )
    },
  )

  it('throws InvalidStageTransitionError for a shipped epic', () => {
    expect(() =>
      epicAtDogfooding({ archiveState: 'shipped' }).returnToStage({ stage: 'prd', nowIso: NOW }),
    ).toThrow(new InvalidStageTransitionError('Cannot return a shipped epic to a planning stage.'))
  })
})
