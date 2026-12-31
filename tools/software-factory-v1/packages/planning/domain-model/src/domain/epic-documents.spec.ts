import { describe, expect, it } from 'vitest'
import { Epic, PlanningDocumentNotFoundError } from '../index'

describe('Epic documents', () => {
  it('throws PlanningDocumentNotFoundError when it writes a document it does not have', () => {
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
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    expect(() =>
      epic.writeDocument({
        docType: 'prd',
        markdown: '# X',
        expectedRevision: 'rev',
        nowIso: '2026-11-28T10:01:00.000Z',
      }),
    ).toThrow(PlanningDocumentNotFoundError)
  })
})
