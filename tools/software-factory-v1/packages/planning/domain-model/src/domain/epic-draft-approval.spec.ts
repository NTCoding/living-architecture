import { describe, expect, it } from 'vitest'
import { Epic, InvalidStageTransitionError, PlanningDocument } from '../index'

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
  it('approves the document of the stage along with the draft', () => {
    const epic = newEpic()

    epic.approveDraft('2026-11-28T10:05:00.000Z')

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
    })

    expect(() => withoutProblemDefinition.approveDraft('2026-11-28T10:05:00.000Z')).toThrow(
      "Cannot approve the draft of stage 'problem-definition' before its drafting phase.",
    )
    expect(withoutProblemDefinition.toSnapshot().stage).toBe('problem-definition')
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
    })

    expect(() => epic.approveDraft('2026-11-28T10:05:00.000Z')).toThrow(InvalidStageTransitionError)
    expect(() => epic.approveDraft('2026-11-28T10:05:00.000Z')).toThrow(
      'Cannot advance a shipped epic.',
    )
  })
})
