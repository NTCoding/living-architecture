import type { KeyValueStorage } from '@software-factory/planning-use-cases'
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
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'
import { type StalePageReloadParts, StalePageError } from './stale-page-reload'

const STALE_PAGE_SENTENCE = 'This page is out of date. Reload the page to reach the factory.'

function createMemoryStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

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

  it('reads a 200 that is the app page as a stale page and reloads once', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => appPageResponse())

    await expect(client.getEpicWorkspace('epic-a')).rejects.toThrow(StalePageError)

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

  it('reads a json answer without reloading the page', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => workspaceAnswer())

    const workspace = await client.getEpicWorkspace('epic-a')

    expect(workspace.epic.slug).toBe('epic-a')
    expect(watch.reloads).toHaveLength(0)
  })

  it('keeps an epic the factory says is not there a 404 rather than a stale page', async () => {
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

  it('reads a board the factory answers as json', async () => {
    const watch = watchReloads()
    const client = new HttpSseFactoryClient({ stalePageReload: watch.parts })
    stubFetch(() => jsonResponse({ planning: [ALL_EPICS_CARD], backlog: [], inProgress: [] }))

    const board = await client.getAllEpicsBoard()

    expect(board.planning).toHaveLength(1)
    expect(watch.reloads).toHaveLength(0)
  })
})
