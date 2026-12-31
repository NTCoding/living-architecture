import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ALL_EPICS_CARD,
  EPIC,
  NOTICE,
  QUESTIONS,
  STAGE_RAIL_ROW,
  appPageResponse,
  jsonResponse,
  stubFetch,
} from './__fixtures__/factory-client-fixtures'
import { createMemoryStorage } from './__fixtures__/memory-storage'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'
import { type StalePageReloadParts, StalePageError } from './stale-page-reload'

const STALE_PAGE_SENTENCE = 'This page is out of date. Reload the page to reach the factory.'

interface ReloadWatch {
  readonly parts: StalePageReloadParts
  readonly reloads: readonly string[]
}

function watchReloads(): ReloadWatch {
  const reloads: string[] = []
  return {
    reloads,
    parts: {
      tabMemory: createMemoryStorage(),
      clock: () => 1_790_000_000_000,
      page: {
        reload: () => {
          reloads.push('reloaded')
        },
      },
    },
  }
}

function workspaceAnswer(): Response {
  return jsonResponse({
    epic: EPIC,
    stageRail: [STAGE_RAIL_ROW],
    documents: [],
    threads: [],
    agentEdits: [NOTICE],
    questions: [QUESTIONS],
  })
}

describe('HttpSseFactoryClient reading a page where an answer belongs', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('rejects with a StalePageError when a 200 holds the app page', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => appPageResponse())

    await expect(client.getEpicWorkspace('epic-a')).rejects.toThrow(StalePageError)
  })

  it('reloads the page once when a 200 holds the app page', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => appPageResponse())

    await client.getEpicWorkspace('epic-a').catch((error: unknown) => error)

    expect(watch.reloads).toHaveLength(1)
  })

  it('asks for a reload instead of reloading again when the same stale page answers twice', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => appPageResponse())

    await expect(client.getEpicWorkspace('epic-a')).rejects.toThrow(STALE_PAGE_SENTENCE)
    await expect(client.getEpicWorkspace('epic-a')).rejects.toThrow(STALE_PAGE_SENTENCE)

    expect(watch.reloads).toHaveLength(1)
  })

  it('does not reload the page when the factory answers a workspace as json', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => workspaceAnswer())

    const workspace = await client.getEpicWorkspace('epic-a')

    expect(workspace.epic.slug).toBe('epic-a')
    expect(watch.reloads).toHaveLength(0)
  })

  it('fails with a 404 rather than a StalePageError for an epic the factory does not know', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() =>
      jsonResponse(
        { error: { code: 'epic-not-found', message: 'The factory holds no epic ddd-expertise.' } },
        404,
      ),
    )

    const failure = await client.getEpicWorkspace('ddd-expertise').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(FactoryHttpError)
    expect(failure instanceof FactoryHttpError ? failure.status : 0).toBe(404)
    expect(watch.reloads).toHaveLength(0)
  })

  it('does not reload the page when the factory answers a board as json', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => jsonResponse({ planning: [ALL_EPICS_CARD], backlog: [], inProgress: [] }))

    const board = await client.getAllEpicsBoard()

    expect(board.planning).toHaveLength(1)
    expect(watch.reloads).toHaveLength(0)
  })
})
