import { describe, expect, it } from 'vitest'
import { AgentRequest, Epic } from '../index'

const EPIC_SNAPSHOT = {
  slug: 'software-factory-ux',
  code: 'EP-15',
  title: 'Software Factory UX',
  summary: 'Collaborative workspace.',
  stage: 'prd-approval',
  archiveState: 'active',
  githubIssueNumbers: [],
  updatedAt: '2026-11-30T10:00:00.000Z',
} as const

describe('AgentRequest', () => {
  it('holds the job and the stage an event asked the agent to work on', () => {
    const request = AgentRequest.fromEpicEvent({ job: 'answers-sent', stage: 'prd-approval' })

    expect(request.toSnapshot()).toStrictEqual({ job: 'answers-sent', stage: 'prd-approval' })
  })

  it('keeps a request read from the agent requests file unchanged', () => {
    const snapshot = { job: 'comment-raised', stage: 'prd-drafting' } as const

    expect(AgentRequest.fromSnapshot(snapshot).toSnapshot()).toStrictEqual(snapshot)
  })

  it('adds one request per event to the epic it belongs to', () => {
    const epic = Epic.rehydrate({
      epic: EPIC_SNAPSHOT,
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [{ job: 'comment-raised', stage: 'prd-drafting' }],
    })

    epic.requestAgentWork({ job: 'answers-sent', stage: 'prd-approval' })

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([
      { job: 'comment-raised', stage: 'prd-drafting' },
      { job: 'answers-sent', stage: 'prd-approval' },
    ])
  })

  it('reports the request it just added', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-30T10:00:00.000Z',
    })

    const added = epic.requestAgentWork({ job: 'agent-notified', stage: 'prd-approval' })

    expect(added).toStrictEqual({ job: 'agent-notified', stage: 'prd-approval' })
    expect(epic.toAgentRequestSnapshots()).toStrictEqual([added])
  })
})
