import type { KeyValueStorage } from '@software-factory/planning-use-cases'

const EPIC_PATH_PREFIX = '/epics/'
const LAST_OPENED_EPIC_KEY = 'software-factory.last-opened-epic'

/** @riviere-role ui-shell */
export interface RailEpic {
  readonly slug: string
  readonly updatedAt: string
}

/** @riviere-role ui-shell */
export interface LastOpenedEpicMemory {
  readonly read: () => string | undefined
  readonly remember: (epicSlug: string) => void
}

/** @riviere-role ui-shell */
export function lastOpenedEpicMemoryIn(storage: KeyValueStorage): LastOpenedEpicMemory {
  return {
    read: () => storage.getItem(LAST_OPENED_EPIC_KEY) ?? undefined,
    remember: (epicSlug) => {
      storage.setItem(LAST_OPENED_EPIC_KEY, epicSlug)
    },
  }
}

/** @riviere-role ui-shell */
export function epicSlugInPath(pathname: string): string | undefined {
  if (!pathname.startsWith(EPIC_PATH_PREFIX)) {
    return undefined
  }
  return decodeURIComponent(pathname.slice(EPIC_PATH_PREFIX.length))
}

/**
 * Where the rail opens when it is asked for an epic: the one opened last while the board still holds
 * it, and the most recently updated epic otherwise. An epic that left the board is no longer a place
 * the rail can go, so a memory of it is read as no memory at all.
 * @riviere-role ui-shell
 */
export function epicToOpenIn(
  epics: readonly RailEpic[],
  lastOpenedSlug: string | undefined,
): string | undefined {
  const openedLast = epics.find((epic) => epic.slug === lastOpenedSlug)
  if (openedLast !== undefined) {
    return openedLast.slug
  }
  return mostRecentlyUpdatedOf(epics)?.slug
}

function mostRecentlyUpdatedOf(epics: readonly RailEpic[]): RailEpic | undefined {
  return epics.reduce<RailEpic | undefined>((latest, epic) => {
    if (latest === undefined || epic.updatedAt > latest.updatedAt) {
      return epic
    }
    return latest
  }, undefined)
}
