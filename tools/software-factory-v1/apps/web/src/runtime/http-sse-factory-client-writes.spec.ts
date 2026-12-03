import { afterEach, describe, expect, it, vi } from 'vitest'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'
import {
  DOCUMENT,
  EPIC,
  NOTICE,
  QUESTIONS,
  THREAD,
  jsonResponse,
  stubFetch,
} from './__fixtures__/factory-client-fixtures'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('HttpSseFactoryClient writes', () => {
  it('creates an epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(EPIC))

    const epic = await client.createEpic({ title: 'Epic A', summary: 'Summary' })

    expect(calls[0]?.url).toBe('/api/epics')
    expect(calls[0]?.init?.method).toBe('POST')
    expect(epic.slug).toBe('epic-a')
  })

  it('writes a planning document', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({ status: 'saved', document: DOCUMENT, detachedThreadIds: ['T-02'] }),
    )

    const outcome = await client.writeDocument({
      epicSlug: 'epic-a',
      docType: 'prd',
      markdown: '# PRD',
      expectedRevision: 'R1',
    })

    expect(outcome).toStrictEqual({
      status: 'saved',
      document: DOCUMENT,
      detachedThreadIds: ['T-02'],
    })
  })

  it('reports a document revision conflict', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ error: { code: 'conflict', message: 'stale' } }, 409))

    const outcome = await client.writeDocument({
      epicSlug: 'epic-a',
      docType: 'prd',
      markdown: '# PRD',
      expectedRevision: 'stale',
      status: 'approved',
    })

    expect(outcome).toStrictEqual({ status: 'conflict', message: 'stale' })
  })

  it('transitions the stage of an epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(EPIC))

    await client.transitionEpicStage({
      epicSlug: 'epic-a',
      action: 'set-stage',
      targetStage: 'prd',
    })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/stage')
    expect(calls[0]?.init?.body).toBe('{"action":"set-stage","targetStage":"prd"}')
  })

  it('creates a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    const thread = await client.createCommentThread({
      epicSlug: 'epic-a',
      docType: 'prd',
      anchor: { quote: 'quote', prefix: '', suffix: '', headingPath: '1' },
      body: 'Why?',
    })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads')
    expect(thread.id).toBe('T-01')
  })

  it('replies to a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    await client.replyToCommentThread({ epicSlug: 'epic-a', threadId: 'T-01', body: 'Yes.' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads/T-01/replies')
  })

  it('resolves a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    await client.resolveCommentThread({ epicSlug: 'epic-a', threadId: 'T-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads/T-01/resolve')
  })

  it('reopens a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    await client.reopenCommentThread({ epicSlug: 'epic-a', threadId: 'T-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads/T-01/reopen')
  })

  it('sends the answers of a round', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(QUESTIONS))

    const sent = await client.sendPlanningStageAnswers({
      epicSlug: 'epic-a',
      stage: 'problem-definition',
      answers: [{ questionId: 'q-who', answer: 'A maintainer.' }],
    })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/questions/answers')
    expect(calls[0]?.init?.body).toBe(
      '{"stage":"problem-definition","answers":[{"questionId":"q-who","answer":"A maintainer."}]}',
    )
    expect(sent.questions[0]?.id).toBe('q-who')
  })

  it('fails with a factory http error when the answered round does not match the contract', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ stage: 'problem-definition' }))

    await expect(
      client.sendPlanningStageAnswers({
        epicSlug: 'epic-a',
        stage: 'problem-definition',
        answers: [{ questionId: 'q-who', answer: 'A maintainer.' }],
      }),
    ).rejects.toThrow(FactoryHttpError)
  })

  it('fails with the sentence the factory wrote when it refuses a round the agent replaced', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse(
        {
          error: {
            code: 'not-found',
            message: "Planning question 'q-who' was not found.",
          },
        },
        404,
      ),
    )

    await expect(
      client.sendPlanningStageAnswers({
        epicSlug: 'epic-a',
        stage: 'problem-definition',
        answers: [{ questionId: 'q-who', answer: 'A maintainer.' }],
      }),
    ).rejects.toThrow("Planning question 'q-who' was not found.")
  })

  it('names the status when the factory answers a failure without a message it can read', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => new Response('<html>proxy error</html>', { status: 502 }))

    await expect(
      client.sendPlanningStageAnswers({
        epicSlug: 'epic-a',
        stage: 'problem-definition',
        answers: [{ questionId: 'q-who', answer: 'A maintainer.' }],
      }),
    ).rejects.toThrow('The factory answered 502 without a failure it could read.')
  })

  it('acknowledges an agent edit notice', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(NOTICE))

    const notice = await client.acknowledgeAgentEdit({ epicSlug: 'epic-a', noticeId: 'E-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/agent-edits/E-01/acknowledge')
    expect(notice.acknowledged).toBe(false)
  })

  it('notifies the agent for a stage', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() =>
      jsonResponse({ agentRequests: [{ job: 'agent-notified', stage: 'prd' }] }),
    )

    const requests = await client.notifyAgent({ epicSlug: 'epic-a', stage: 'prd' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/notify-agent')
    expect(calls[0]?.init?.body).toBe('{"stage":"prd"}')
    expect(requests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
  })

  it('fails with a factory http error when the notify-agent response breaks the contract', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ wrong: true }))

    await expect(client.notifyAgent({ epicSlug: 'epic-a', stage: 'prd' })).rejects.toThrow(
      FactoryHttpError,
    )
  })
})
