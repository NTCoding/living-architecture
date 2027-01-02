import { afterEach, describe, expect, it, vi } from 'vitest'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'

const EPIC = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd',
  archiveState: 'active',
  githubIssueNumbers: [501],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const STAGE_RAIL_ROW = {
  stage: 'problem-definition',
  ordinal: 1,
  label: 'Problem definition',
  agentWork: 'Interviews you about the problem.',
  state: 'current',
  documentType: 'problem-definition',
  phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
}

function stubWorkspace(stageRail: readonly unknown[]): void {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          epic: EPIC,
          stageRail,
          documents: [],
          threads: [],
          agentEdits: [],
          questions: [],
          agentRequests: [{ job: 'agent-notified', stage: 'prd' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    ),
  )
}

describe('HttpSseFactoryClient.getEpicWorkspace', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the stage rail of the epic', async () => {
    stubWorkspace([STAGE_RAIL_ROW])

    const workspace = await new HttpSseFactoryClient().getEpicWorkspace('epic-a')

    expect(workspace.stageRail[0]?.stage).toBe('problem-definition')
    expect(workspace.stageRail[0]?.phase).toStrictEqual({
      status: 'preparing',
      preparation: 'questionnaire',
      waitingOn: 'you',
    })
  })

  it('returns the requests that wait for the agent', async () => {
    stubWorkspace([STAGE_RAIL_ROW])

    const workspace = await new HttpSseFactoryClient().getEpicWorkspace('epic-a')

    expect(workspace.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
  })

  it('throws FactoryHttpError when a stage rail row has an unknown stage', async () => {
    stubWorkspace([{ stage: 'not-a-stage' }])

    await expect(new HttpSseFactoryClient().getEpicWorkspace('epic-a')).rejects.toBeInstanceOf(
      FactoryHttpError,
    )
  })
})
