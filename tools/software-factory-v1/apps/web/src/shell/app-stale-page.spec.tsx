import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ALL_EPICS_CARD,
  RUN,
  appPageResponse,
  jsonResponse,
  stubFetch,
} from '../runtime/__fixtures__/factory-client-fixtures'
import { createMemoryStorage } from '../runtime/__fixtures__/memory-storage'
import type { EventSourceLike } from '../runtime/factory-event-stream'
import { HttpSseFactoryClient } from '../runtime/http-sse-factory-client'
import { type StalePageReloadParts } from '../runtime/stale-page-reload'
import { FactoryApp } from './app'

const EPIC_SLUG = 'epic-a'
const STALE_PAGE_SENTENCE = 'This page is out of date. Reload the page to reach the factory.'

class UnroutedRequestError extends Error {
  constructor(url: string) {
    super(`Expected the page to ask for a route the spec answers, got ${url}`)
    this.name = 'UnroutedRequestError'
  }
}

interface ReloadWatch {
  readonly parts: StalePageReloadParts
  readonly reloads: readonly string[]
}

function watchReloads(): ReloadWatch {
  const reloads: string[] = []
  const memory = createMemoryStorage()
  return {
    reloads,
    parts: {
      tabMemory: memory,
      clock: () => 1_790_000_000_000,
      page: {
        reload: () => {
          reloads.push('reloaded')
        },
      },
    },
  }
}

const silentEventSource: EventSourceLike = {
  addEventListener: () => undefined,
  close: () => undefined,
}

function clientOf(watch: ReloadWatch): HttpSseFactoryClient {
  return new HttpSseFactoryClient({
    stalePageReload: watch.parts,
    eventSourceFactory: () => silentEventSource,
  })
}

function answerOf(url: string): Response {
  if (url === `/api/epics/${EPIC_SLUG}`) {
    return appPageResponse()
  }
  if (url === '/api/boards/all-epics') {
    return jsonResponse({ planning: [ALL_EPICS_CARD], backlog: [], inProgress: [] })
  }
  if (url === '/api/boards/shipped') {
    return jsonResponse({ epics: [] })
  }
  if (url === '/api/runs') {
    return jsonResponse([RUN])
  }
  if (url === '/api/inbox') {
    return jsonResponse({ unreadCount: 0, items: [] })
  }
  if (url === '/api/runtime') {
    return jsonResponse({
      environment: 'sandbox',
      readOnly: false,
      agentMode: 'connected',
      agentLastSeenAt: null,
    })
  }
  throw new UnroutedRequestError(url)
}

describe('FactoryApp reading an epic workspace from a factory that serves its own page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reloads the page once', async () => {
    const watch = watchReloads()
    stubFetch((call) => answerOf(call.url))

    render(<FactoryApp client={clientOf(watch)} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    await screen.findByText(STALE_PAGE_SENTENCE, {}, { timeout: 15_000 })
    expect(watch.reloads).toHaveLength(1)
  }, 20_000)

  it('says the page is out of date rather than that the epic is missing', async () => {
    const watch = watchReloads()
    stubFetch((call) => answerOf(call.url))

    render(<FactoryApp client={clientOf(watch)} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    expect(
      await screen.findByText(STALE_PAGE_SENTENCE, {}, { timeout: 15_000 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Epic not found' })).toBeNull()
  }, 20_000)

  it('does not reload again when a tab that already reloaded meets the same page', async () => {
    const watch = watchReloads()
    stubFetch((call) => answerOf(call.url))

    const reloadedTab = render(
      <FactoryApp client={clientOf(watch)} initialEntries={[`/epics/${EPIC_SLUG}`]} />,
    )
    await screen.findByText(STALE_PAGE_SENTENCE, {}, { timeout: 15_000 })
    expect(watch.reloads).toHaveLength(1)

    reloadedTab.unmount()
    render(<FactoryApp client={clientOf(watch)} initialEntries={[`/epics/${EPIC_SLUG}`]} />)

    expect(
      await screen.findByText(STALE_PAGE_SENTENCE, {}, { timeout: 15_000 }),
    ).toBeInTheDocument()
    expect(watch.reloads).toHaveLength(1)
  }, 20_000)
})
