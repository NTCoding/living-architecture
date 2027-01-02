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

describe('HttpSseFactoryClient.createEpic', () => {
  it('creates an epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(EPIC))

    const epic = await client.createEpic({ title: 'Epic A', summary: 'Summary' })

    expect(calls[0]?.url).toBe('/api/epics')
    expect(calls[0]?.init?.method).toBe('POST')
    expect(epic.slug).toBe('epic-a')
  })
})

describe('HttpSseFactoryClient.writeDocument', () => {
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

  it('reports a conflict when the revision is stale', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ error: { code: 'conflict', message: 'stale' } }, 409))

    const outcome = await client.writeDocument({
      epicSlug: 'epic-a',
      docType: 'prd',
      markdown: '# PRD',
      expectedRevision: 'stale',
      status: 'approved',
    })

    expect(outcome).toStrictEqual({ status: 'conflict' })
  })
})

describe('HttpSseFactoryClient.transitionEpicStage', () => {
  it('returns the epic to the given stage', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(EPIC))

    await client.transitionEpicStage({
      epicSlug: 'epic-a',
      action: 'return-to-stage',
      targetStage: 'prd',
    })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/stage')
    expect(calls[0]?.init?.body).toBe('{"action":"return-to-stage","targetStage":"prd"}')
  })

  it('approves the revision that the person read', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(EPIC))

    await client.transitionEpicStage({
      epicSlug: 'epic-a',
      action: 'approve-draft',
      readRevision: 'revision-7',
    })

    expect(calls[0]?.init?.body).toBe('{"action":"approve-draft","readRevision":"revision-7"}')
  })
})

describe('HttpSseFactoryClient.createCommentThread', () => {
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

  it('sends the comment again when the factory saved another write to the epic first', async () => {
    const answers = [
      jsonResponse({ error: { code: 'epic-changed', message: 'Try it again.' } }, 409),
      jsonResponse(THREAD),
    ]
    const calls = stubFetch(() => answers.shift() ?? jsonResponse({}, 500))

    const thread = await new HttpSseFactoryClient().createCommentThread({
      epicSlug: 'epic-a',
      docType: 'prd',
      anchor: { quote: 'quote', prefix: '', suffix: '', headingPath: '1' },
      body: 'Why?',
    })

    expect(thread.id).toBe('T-01')
    expect(calls).toHaveLength(2)
    expect(calls[1]?.init?.body).toBe(calls[0]?.init?.body)
  })
})

describe('HttpSseFactoryClient.replyToCommentThread', () => {
  it('replies to a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    await client.replyToCommentThread({ epicSlug: 'epic-a', threadId: 'T-01', body: 'Yes.' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads/T-01/replies')
  })

  it('throws the message of the factory after five requests that clash with another write', async () => {
    const calls = stubFetch(() =>
      jsonResponse({ error: { code: 'epic-changed', message: 'Try it again.' } }, 409),
    )

    await expect(
      new HttpSseFactoryClient().replyToCommentThread({
        epicSlug: 'epic-a',
        threadId: 'T-01',
        body: 'Yes.',
      }),
    ).rejects.toThrow('Try it again.')
    expect(calls).toHaveLength(5)
  })
})

describe('HttpSseFactoryClient.resolveCommentThread', () => {
  it('resolves a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    await client.resolveCommentThread({ epicSlug: 'epic-a', threadId: 'T-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads/T-01/resolve')
  })
})

describe('HttpSseFactoryClient.reopenCommentThread', () => {
  it('reopens a comment thread', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(THREAD))

    await client.reopenCommentThread({ epicSlug: 'epic-a', threadId: 'T-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/threads/T-01/reopen')
  })
})

describe('HttpSseFactoryClient.sendPlanningStageAnswers', () => {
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

  it('throws FactoryHttpError when the answered round does not match the contract', async () => {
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

  it('throws the message of the factory when the agent has replaced the round', async () => {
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

  it('throws an error with the status when the failure has no message it can read', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => new Response('<html>proxy error</html>', { status: 502 }))

    await expect(
      client.sendPlanningStageAnswers({
        epicSlug: 'epic-a',
        stage: 'problem-definition',
        answers: [{ questionId: 'q-who', answer: 'A maintainer.' }],
      }),
    ).rejects.toThrow('The factory reported an error without a reason (status 502).')
  })
})

describe('HttpSseFactoryClient.acknowledgeAgentEdit', () => {
  it('acknowledges an agent edit notice', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(NOTICE))

    const notice = await client.acknowledgeAgentEdit({ epicSlug: 'epic-a', noticeId: 'E-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/agent-edits/E-01/acknowledge')
    expect(notice.acknowledged).toBe(false)
  })
})

describe('HttpSseFactoryClient.notifyAgent', () => {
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

  it('throws FactoryHttpError when the response does not match the contract', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ wrong: true }))

    await expect(client.notifyAgent({ epicSlug: 'epic-a', stage: 'prd' })).rejects.toThrow(
      FactoryHttpError,
    )
  })
})

describe('HttpSseFactoryClient with a write the factory rejects', () => {
  it.each([
    {
      write: 'a document',
      send: (client: HttpSseFactoryClient) =>
        client.writeDocument({
          epicSlug: 'epic-a',
          docType: 'prd',
          markdown: '# PRD',
          expectedRevision: 'R1',
        }),
    },
    {
      write: 'a new epic',
      send: (client: HttpSseFactoryClient) => client.createEpic({ title: 'A', summary: 'B' }),
    },
  ])('throws the message of the factory for $write', async ({ send }) => {
    stubFetch(() =>
      jsonResponse({ error: { code: 'read-only', message: 'Nothing was applied.' } }, 409),
    )

    await expect(send(new HttpSseFactoryClient())).rejects.toThrow('Nothing was applied.')
  })
})

describe('HttpSseFactoryClient with 2 writes at the same moment', () => {
  it('waits for the response to the first write before it sends the second one', async () => {
    const seen: string[] = []
    stubFetch(async ({ url }) => {
      seen.push(`sent ${url}`)
      await new Promise((resolve) => {
        setTimeout(resolve, 5)
      })
      seen.push(`answered ${url}`)
      return url.endsWith('/T-01/read')
        ? jsonResponse({ error: { code: 'not-found', message: 'No such thread.' } }, 404)
        : jsonResponse(THREAD)
    })
    const client = new HttpSseFactoryClient()

    const outcomes = await Promise.allSettled([
      client.markCommentThreadRead({ epicSlug: 'epic-a', threadId: 'T-01' }),
      client.resolveCommentThread({ epicSlug: 'epic-a', threadId: 'T-02' }),
    ])

    expect(outcomes.map((outcome) => outcome.status)).toStrictEqual(['rejected', 'fulfilled'])
    expect(seen).toStrictEqual([
      'sent /api/epics/epic-a/threads/T-01/read',
      'answered /api/epics/epic-a/threads/T-01/read',
      'sent /api/epics/epic-a/threads/T-02/resolve',
      'answered /api/epics/epic-a/threads/T-02/resolve',
    ])
  })
})

describe('HttpSseFactoryClient.putPlanOnGitHub', () => {
  it('requests a pull request for the plan of the epic', async () => {
    const calls = stubFetch(() => jsonResponse({}))

    await new HttpSseFactoryClient().putPlanOnGitHub('epic-a')

    expect(calls[0]?.url).toBe('/api/epics/epic-a/plan-on-github')
    expect(calls[0]?.init?.method).toBe('POST')
  })

  it('throws the reason when GitHub is not available', async () => {
    const reason = 'Sign in with "gh auth login".'
    stubFetch(() => jsonResponse({ error: { code: 'unavailable', message: reason } }, 503))

    await expect(new HttpSseFactoryClient().putPlanOnGitHub('epic-a')).rejects.toThrow(
      new FactoryHttpError(503, 'unavailable', reason),
    )
  })
})
