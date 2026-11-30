import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EventSourceLike } from './factory-event-stream'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'

const RUN = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const EPIC = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd-approval',
  archiveState: 'active',
  githubIssueNumbers: [501],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const DOCUMENT = {
  epicSlug: 'epic-a',
  docType: 'prd',
  title: 'Product Requirements Document',
  markdown: '# PRD',
  revision: 'R1',
  status: 'draft',
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const THREAD = {
  id: 'T-01',
  epicSlug: 'epic-a',
  docType: 'prd',
  anchor: { quote: 'quote', prefix: '', suffix: '', headingPath: '1' },
  anchorState: 'attached',
  status: 'open',
  messages: [],
  createdAt: '2026-11-29T09:00:00.000Z',
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const STAGE_RAIL_ROW = {
  stage: 'problem-definition',
  ordinal: 1,
  label: 'Problem definition',
  agentWork: 'Interviews you about the problem.',
  state: 'current',
  humanGate: 'conversation-and-approval',
  documentType: 'problem-definition',
  waiting: { status: 'answers', documentType: 'problem-definition' },
  returnsTo: [],
}

const NOTICE = {
  id: 'E-01',
  epicSlug: 'epic-a',
  docType: 'prd',
  kind: 'applied',
  summary: 'Applied.',
  createdAt: '2026-11-29T09:00:00.000Z',
  acknowledged: false,
}

const QUESTIONS = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-29T09:00:00.000Z',
  questions: [{ id: 'q-who', question: 'Who has the problem?' }],
}

const ALL_EPICS_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  column: 'planning',
  stage: 'prd-approval',
  openThreadCount: 0,
  mergedTicketCount: 0,
  totalTicketCount: 0,
  activeRunCount: 0,
  hasAnomaly: false,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const PLANNING_CARD = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd-approval',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const SHIPPED_EPIC = {
  slug: 'epic-a',
  code: 'EP-01',
  title: 'Epic A',
  summary: 'Summary',
  mergedTicketCount: 1,
  totalTicketCount: 1,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

interface FetchCall {
  readonly url: string
  readonly init: RequestInit | undefined
}

function stubFetch(handler: (call: FetchCall) => Response): FetchCall[] {
  const calls: FetchCall[] = []
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init }
    calls.push(call)
    return Promise.resolve(handler(call))
  })
  return calls
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('HttpSseFactoryClient reads', () => {
  it('reads the all epics board', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ planning: [ALL_EPICS_CARD], backlog: [], inProgress: [] }))

    const board = await client.getAllEpicsBoard()

    expect(board.planning[0]?.slug).toBe('epic-a')
  })

  it('reads the planning board for a grouping', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() =>
      jsonResponse({
        grouping: '10-stage',
        columns: [{ id: 'discovery', label: 'Discovery', stages: [], cards: [PLANNING_CARD] }],
      }),
    )

    await client.getPlanningBoard('10-stage')

    expect(calls[0]?.url).toBe('/api/boards/planning?grouping=10-stage')
  })

  it('reads the execution board of every epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() =>
      jsonResponse({ columns: [{ column: 'implementing', label: 'Implementing', runs: [RUN] }] }),
    )

    const board = await client.getExecutionBoard()

    expect(calls[0]?.url).toBe('/api/boards/execution')
    expect(board.columns[0]?.runs).toHaveLength(1)
  })

  it('reads the execution board of one epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse({ columns: [] }))

    await client.getExecutionBoard('epic-a')

    expect(calls[0]?.url).toBe('/api/boards/execution?epic=epic-a')
  })

  it('reads the execution runs of one epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse([RUN]))

    const runs = await client.listExecutionRuns('epic-a')

    expect(calls[0]?.url).toBe('/api/runs?epic=epic-a')
    expect(runs[0]?.runId).toBe('issue-501-35')
  })

  it('reads every execution run', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse([RUN]))

    await client.listExecutionRuns()

    expect(calls[0]?.url).toBe('/api/runs')
  })

  it('reads the shipped archive', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ epics: [SHIPPED_EPIC] }))

    const archive = await client.getShippedArchive()

    expect(archive.epics[0]?.mergedTicketCount).toBe(1)
  })

  it('reads the inbox', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ unreadCount: 0, items: [] }))

    const inbox = await client.getInbox()

    expect(inbox.unreadCount).toBe(0)
  })

  it('reads the runtime environment and rejects invalid payloads', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ environment: 'sandbox', readOnly: false }))
    expect(await client.getRuntimeEnvironment()).toBe('sandbox')

    stubFetch(() => jsonResponse({ environment: 'unknown' }))
    await expect(client.getRuntimeEnvironment()).rejects.toThrow(FactoryHttpError)
  })

  it('reads the workspace of an epic', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({
        epic: EPIC,
        stageRail: [STAGE_RAIL_ROW],
        documents: [DOCUMENT],
        threads: [THREAD],
        agentEdits: [NOTICE],
        questions: [QUESTIONS],
      }),
    )

    const workspace = await client.getEpicWorkspace('epic-a')

    expect(workspace.epic.slug).toBe('epic-a')
    expect(workspace.stageRail[0]?.stage).toBe('problem-definition')
    expect(workspace.questions[0]?.questions).toHaveLength(1)
    expect(workspace.threads[0]?.id).toBe('T-01')
  })

  it('reads a planning document', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(DOCUMENT))

    const document = await client.readPlanningDocument('epic-a', 'prd')

    expect(calls[0]?.url).toBe('/api/epics/epic-a/docs/prd')
    expect(document.revision).toBe('R1')
  })

  it('reads the milestone tickets of an epic', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({
        epicSlug: 'epic-a',
        availability: { status: 'available' },
        deliveryPlan: 'missing',
        milestones: [],
        unassignedTickets: [],
        changeRequests: [],
      }),
    )

    const tickets = await client.getMilestoneTickets({
      epicSlug: 'epic-a',
      deliveryMarkdown: '# Delivery',
      githubIssueNumbers: [501],
    })

    expect(tickets.availability).toStrictEqual({ status: 'available' })
  })

  it('reads the spans of a run', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ runId: 'issue-501-35', totalTokens: 0, spans: [] }))

    const spans = await client.getRunSpansAndTokens('issue-501-35')

    expect(spans.totalTokens).toBe(0)
  })

  it('reads the tool calls of a run', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ runId: 'issue-501-35', totalCalls: 0, calls: [] }))

    const calls = await client.getRunToolCalls('issue-501-35')

    expect(calls.totalCalls).toBe(0)
  })

  it('reads the transcripts of a run for one agent', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse({ runId: 'issue-501-35', messages: [] }))

    await client.getRunTranscripts('issue-501-35', 'issue-501-planner')

    expect(calls[0]?.url).toBe('/api/runs/issue-501-35/transcripts?agentId=issue-501-planner')
  })

  it('reads the transcripts of a run for every agent', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse({ runId: 'issue-501-35', messages: [] }))

    await client.getRunTranscripts('issue-501-35')

    expect(calls[0]?.url).toBe('/api/runs/issue-501-35/transcripts')
  })

  it('fails with a factory http error when a board does not match the contract', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ planning: 'not a board' }))

    await expect(client.getAllEpicsBoard()).rejects.toThrow(FactoryHttpError)
  })

  it('fails with a factory http error when the server refuses the request', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() => jsonResponse({ error: { code: 'unavailable', message: 'offline' } }, 503))

    await expect(client.getInbox()).rejects.toThrow(FactoryHttpError)
  })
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
      targetStage: 'prd-drafting',
    })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/stage')
    expect(calls[0]?.init?.body).toBe('{"action":"set-stage","targetStage":"prd-drafting"}')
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

  it('acknowledges an agent edit notice', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse(NOTICE))

    const notice = await client.acknowledgeAgentEdit({ epicSlug: 'epic-a', noticeId: 'E-01' })

    expect(calls[0]?.url).toBe('/api/epics/epic-a/agent-edits/E-01/acknowledge')
    expect(notice.acknowledged).toBe(false)
  })
})

describe('HttpSseFactoryClient subscription', () => {
  it('subscribes to the event stream of the configured base url', () => {
    const openedUrls: string[] = []
    const listeners = new Map<string, () => void>()
    const source: EventSourceLike = {
      addEventListener: (event, listener) => {
        listeners.set(event, listener)
      },
      close: () => undefined,
    }
    const received: string[] = []
    const client = new HttpSseFactoryClient({
      baseUrl: 'http://127.0.0.1:4848',
      eventSourceFactory: (url) => {
        openedUrls.push(url)
        return source
      },
    })

    const unsubscribe = client.subscribe((event) => received.push(event))
    listeners.get('planning-changed')?.()
    unsubscribe()

    expect(openedUrls).toStrictEqual(['http://127.0.0.1:4848/api/events'])
    expect(received).toStrictEqual(['planning-changed'])
  })
})
