import type { KeyValueStorage } from '@software-factory/planning-use-cases'

const RELOAD_MARK_KEY = 'software-factory.stale-page-reload-at'

// A tab whose reload did not bring a fresh bundle would reload again on the same stale answer, and
// keep reloading, telling the person nothing. This window is how long one reload counts as spent
// for the tab: a page load finishes well inside it, and a person reloading by hand after reading
// the sentence is past it.
const RELOAD_QUIET_WINDOW_MS = 30_000

const STALE_PAGE_SENTENCE = 'This page is out of date. Reload the page to reach the factory.'

/** @riviere-role ui-client */
export class StalePageError extends Error {
  constructor() {
    super(STALE_PAGE_SENTENCE)
    this.name = 'StalePageError'
  }
}

/** @riviere-role ui-client */
export interface ReloadablePage {
  reload(): void
}

/** @riviere-role ui-client */
export interface StalePageReloadParts {
  readonly tabMemory: KeyValueStorage
  readonly clock: () => number
  readonly page: ReloadablePage
}

function createReloadMemory(): KeyValueStorage {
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

const memoryWithoutTabStorage = createReloadMemory()

function tabMemory(): KeyValueStorage {
  if (typeof globalThis.sessionStorage !== 'undefined') {
    return globalThis.sessionStorage
  }
  return memoryWithoutTabStorage
}

/** @riviere-role ui-client */
export function browserStalePageReloadParts(): StalePageReloadParts {
  return { tabMemory: tabMemory(), clock: Date.now, page: globalThis.location }
}

function reloadedAtIn(memory: KeyValueStorage): number | undefined {
  const marked = memory.getItem(RELOAD_MARK_KEY)
  if (marked === null) {
    return undefined
  }
  const reloadedAt = Number(marked)
  if (!Number.isFinite(reloadedAt)) {
    return undefined
  }
  return reloadedAt
}

/** @riviere-role ui-client */
export function reloadStalePageOnce(parts: StalePageReloadParts): void {
  const reloadedAt = reloadedAtIn(parts.tabMemory)
  if (reloadedAt !== undefined && parts.clock() - reloadedAt < RELOAD_QUIET_WINDOW_MS) {
    return
  }
  parts.tabMemory.setItem(RELOAD_MARK_KEY, String(parts.clock()))
  parts.page.reload()
}
