import type { AgentRequestSnapshot } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { Epic } from '../index'

const COMMENT_RAISED: AgentRequestSnapshot = { job: 'comment-raised', stage: 'prd' }
const ANSWERS_SENT: AgentRequestSnapshot = { job: 'answers-sent', stage: 'prd' }

function epicWithRequests(...agentRequests: readonly AgentRequestSnapshot[]): Epic {
  return Epic.rehydrate({
    epic: {
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      stage: 'prd',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-30T10:00:00.000Z',
    },
    documents: [],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests,
    loadedRevision: 'rev-1',
  })
}

describe('Epic.requestAgentWork', () => {
  it('adds the request after the requests the epic already has', () => {
    const epic = epicWithRequests(COMMENT_RAISED)

    epic.requestAgentWork(ANSWERS_SENT)

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([COMMENT_RAISED, ANSWERS_SENT])
  })

  it('returns the request', () => {
    expect(epicWithRequests().requestAgentWork(ANSWERS_SENT)).toStrictEqual(ANSWERS_SENT)
  })

  it('has a request once when the same work is requested twice', () => {
    const epic = epicWithRequests()

    epic.requestAgentWork(ANSWERS_SENT)
    epic.requestAgentWork(ANSWERS_SENT)

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([ANSWERS_SENT])
  })
})

describe('Epic.completeAgentRequest', () => {
  it('removes only the request with the same job and stage', () => {
    const epic = epicWithRequests(COMMENT_RAISED, ANSWERS_SENT)

    epic.completeAgentRequest(COMMENT_RAISED)

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([ANSWERS_SENT])
  })

  it('returns true for a request that the epic has', () => {
    expect(epicWithRequests(COMMENT_RAISED).completeAgentRequest(COMMENT_RAISED)).toBe(true)
  })

  it('returns false for a request of another stage', () => {
    const epic = epicWithRequests(COMMENT_RAISED)

    expect(epic.completeAgentRequest({ job: 'comment-raised', stage: 'architecture' })).toBe(false)
  })
})
