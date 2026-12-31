import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EventSourceLike } from './factory-event-stream'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'
import {
  ALL_EPICS_CARD,
  DOCUMENT,
  EPIC,
  NOTICE,
  PLANNING_CARD,
  QUESTIONS,
  RUN,
  SHIPPED_EPIC,
  STAGE_RAIL_ROW,
  THREAD,
  jsonResponse,
  stubFetch,
} from './__fixtures__/factory-client-fixtures'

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
        grouping: 'stage-by-stage',
        columns: [{ id: 'discovery', label: 'Discovery', stages: [], cards: [PLANNING_CARD] }],
      }),
    )

    await client.getPlanningBoard('stage-by-stage')

    expect(calls[0]?.url).toBe('/api/boards/planning?grouping=stage-by-stage')
  })

  it('reads the execution board of every epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() =>
      jsonResponse({
        ticketsToBuild: [],
        columns: [{ column: 'implementing', label: 'Implementing', runs: [RUN] }],
      }),
    )

    const board = await client.getExecutionBoard()

    expect(calls[0]?.url).toBe('/api/boards/execution')
    expect(board.columns[0]?.runs).toHaveLength(1)
  })

  it('reads the execution board of one epic', async () => {
    const client = new HttpSseFactoryClient()

    const calls = stubFetch(() => jsonResponse({ ticketsToBuild: [], columns: [] }))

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

  it('reads the runtime report of a run that has seen an agent', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({
        environment: 'sandbox',
        readOnly: false,
        agentMode: 'connected',
        agentLastSeenAt: '2026-12-05T23:14:07.000Z',
      }),
    )

    expect(await client.getRuntimeReport()).toStrictEqual({
      environment: 'sandbox',
      agentMode: 'connected',
      agentLastSeenAt: '2026-12-05T23:14:07.000Z',
    })
  })

  it('reads the runtime report of a run that has seen no agent yet', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({
        environment: 'repository',
        readOnly: false,
        agentMode: 'pi',
        agentLastSeenAt: null,
      }),
    )

    expect(await client.getRuntimeReport()).toStrictEqual({
      environment: 'repository',
      agentMode: 'pi',
      agentLastSeenAt: null,
    })
  })

  it('rejects a runtime report from an environment it does not know', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({ environment: 'unknown', agentMode: 'pi', agentLastSeenAt: null }),
    )

    await expect(client.getRuntimeReport()).rejects.toThrow(FactoryHttpError)
  })

  it('rejects a runtime report whose agentLastSeenAt is not a moment', async () => {
    const client = new HttpSseFactoryClient()

    stubFetch(() =>
      jsonResponse({ environment: 'sandbox', agentMode: 'pi', agentLastSeenAt: 'yesterday' }),
    )

    await expect(client.getRuntimeReport()).rejects.toThrow(FactoryHttpError)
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

    const tickets = await client.getMilestoneTickets('epic-a')

    expect(tickets.availability).toStrictEqual({ status: 'available' })
  })

  it('reads where the plan of an epic is on GitHub', async () => {
    const calls = stubFetch(() => jsonResponse({ status: 'on-main' }))

    expect(await new HttpSseFactoryClient().getPlanOnGitHub('epic-a')).toStrictEqual({
      status: 'on-main',
    })
    expect(calls[0]?.url).toBe('/api/epics/epic-a/plan-on-github')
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
