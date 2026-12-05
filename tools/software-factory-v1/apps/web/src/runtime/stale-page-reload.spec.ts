import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  browserStalePageReloadParts,
  reloadStalePageOnce,
  type StalePageReloadParts,
} from './stale-page-reload'

const THIRTY_SECONDS_MS = 30_000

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
  readonly tabMemory: KeyValueStorage
  readonly reloads: readonly number[]
  readonly moveTo: (moment: number) => void
}

function watchReloads(): ReloadWatch {
  const tabMemory = createMemoryStorage()
  const reloads: number[] = []
  const clock = { now: 1_790_000_000_000 }
  return {
    tabMemory,
    reloads,
    moveTo: (moment) => {
      clock.now = moment
    },
    parts: {
      tabMemory,
      clock: () => clock.now,
      page: {
        reload: () => {
          reloads.push(clock.now)
        },
      },
    },
  }
}

describe('reloadStalePageOnce', () => {
  it('reloads a page whose tab has not spent a reload yet', () => {
    const watch = watchReloads()

    reloadStalePageOnce(watch.parts)

    expect(watch.reloads).toHaveLength(1)
  })

  it('leaves the page alone when the tab already reloaded inside the quiet window', () => {
    const watch = watchReloads()
    reloadStalePageOnce(watch.parts)
    watch.moveTo(1_790_000_000_000 + THIRTY_SECONDS_MS - 1)

    reloadStalePageOnce(watch.parts)

    expect(watch.reloads).toHaveLength(1)
  })

  it('reloads again once the quiet window since the last reload has passed', () => {
    const watch = watchReloads()
    reloadStalePageOnce(watch.parts)
    watch.moveTo(1_790_000_000_000 + THIRTY_SECONDS_MS)

    reloadStalePageOnce(watch.parts)

    expect(watch.reloads).toStrictEqual([1_790_000_000_000, 1_790_000_030_000])
  })

  it('reloads when the tab left a mark it cannot read as a moment', () => {
    const watch = watchReloads()
    watch.tabMemory.setItem('software-factory.stale-page-reload-at', 'not-a-moment')

    reloadStalePageOnce(watch.parts)

    expect(watch.reloads).toHaveLength(1)
  })
})

describe('browserStalePageReloadParts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the reload mark in the storage of the tab it runs in', () => {
    const parts = browserStalePageReloadParts()

    parts.tabMemory.setItem('spec-key', 'spec-value')

    expect(globalThis.sessionStorage.getItem('spec-key')).toBe('spec-value')
    expect(parts.clock()).toBeLessThanOrEqual(Date.now())
    parts.tabMemory.removeItem('spec-key')
    expect(globalThis.sessionStorage.getItem('spec-key')).toBeNull()
  })

  it('keeps the reload mark in memory when the tab has no storage it can reach', () => {
    vi.stubGlobal('sessionStorage', undefined)
    const parts = browserStalePageReloadParts()

    parts.tabMemory.setItem('spec-key', 'spec-value')

    expect(parts.tabMemory.getItem('spec-key')).toBe('spec-value')
    parts.tabMemory.removeItem('spec-key')
    expect(parts.tabMemory.getItem('spec-key')).toBeNull()
  })
})
