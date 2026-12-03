import { describe, expect, it } from 'vitest'
import { AgentRequest, Epic } from '../index'

const EPIC_SNAPSHOT = {
  slug: 'software-factory-ux',
  code: 'EP-15',
  title: 'Software Factory UX',
  summary: 'Collaborative workspace.',
  stage: 'prd',
  archiveState: 'active',
  githubIssueNumbers: [],
  updatedAt: '2026-11-30T10:00:00.000Z',
} as const

function openingRound(idPrefix: string) {
  return [1, 2, 3, 4].map((position) => ({
    id: `${idPrefix}-${String(position)}`,
    round: 1,
    question: `Question ${String(position)}?`,
  }))
}

describe('AgentRequest', () => {
  it('holds the job and the stage an event asked the agent to work on', () => {
    const request = AgentRequest.fromEpicEvent({ job: 'answers-sent', stage: 'prd' })

    expect(request.toSnapshot()).toStrictEqual({ job: 'answers-sent', stage: 'prd' })
  })

  it('keeps a request read from the agent requests file unchanged', () => {
    const snapshot = { job: 'comment-raised', stage: 'prd' } as const

    expect(AgentRequest.fromSnapshot(snapshot).toSnapshot()).toStrictEqual(snapshot)
  })

  it('adds one request per event to the epic it belongs to', () => {
    const epic = Epic.rehydrate({
      epic: EPIC_SNAPSHOT,
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [{ job: 'comment-raised', stage: 'prd' }],
    })

    epic.requestAgentWork({ job: 'answers-sent', stage: 'prd' })

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([
      { job: 'comment-raised', stage: 'prd' },
      { job: 'answers-sent', stage: 'prd' },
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

    const added = epic.requestAgentWork({ job: 'agent-notified', stage: 'prd' })

    expect(added).toStrictEqual({ job: 'agent-notified', stage: 'prd' })
    expect(epic.toAgentRequestSnapshots()).toStrictEqual([added])
  })

  it('deduplicates identical requests and removes matching requests on completion', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-30T10:00:00.000Z',
    })

    const first = epic.requestAgentWork({ job: 'agent-notified', stage: 'prd' })
    const duplicate = epic.requestAgentWork({ job: 'agent-notified', stage: 'prd' })
    epic.requestAgentWork({ job: 'answers-sent', stage: 'prd' })

    expect(duplicate).toStrictEqual(first)
    expect(epic.completeAgentRequest({ job: 'agent-notified', stage: 'architecture' })).toBe(false)
    expect(epic.completeAgentRequest({ job: 'agent-notified', stage: 'prd' })).toBe(true)
    expect(epic.toAgentRequestSnapshots()).toStrictEqual([{ job: 'answers-sent', stage: 'prd' }])
  })

  it('links a GitHub milestone and issue numbers onto the epic snapshot', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-30T10:00:00.000Z',
    })

    const linked = epic.linkGithubIssues({
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502],
      nowIso: '2026-11-30T10:15:00.000Z',
    })

    expect(linked.githubMilestone).toBe('software-factory-ux')
    expect(linked.githubIssueNumbers).toStrictEqual([501, 502])
    expect(linked.updatedAt).toBe('2026-11-30T10:15:00.000Z')
  })

  it('inserts and replaces published stage questions for an epic', () => {
    const epic = Epic.createNew({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Collaborative workspace.',
      nowIso: '2026-11-30T10:00:00.000Z',
    })

    const initial = epic.publishStageQuestions({
      stage: 'problem-definition',
      questions: openingRound('q'),
      nowIso: '2026-11-30T10:05:00.000Z',
    })
    const otherStage = epic.publishStageQuestions({
      stage: 'architecture',
      questions: openingRound('q-arch'),
      nowIso: '2026-11-30T10:06:00.000Z',
    })
    const replaced = epic.publishStageQuestions({
      stage: 'problem-definition',
      questions: openingRound('q-replaced'),
      nowIso: '2026-11-30T10:10:00.000Z',
    })

    expect(initial.questions[0]?.id).toBe('q-1')
    expect(replaced.questions[0]?.id).toBe('q-replaced-1')
    expect(epic.toQuestionSnapshots()).toStrictEqual([replaced, otherStage])
  })
})
