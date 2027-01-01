import type { KeyValueStorage } from '@software-factory/planning-use-cases'

const EPIC_PATH_PREFIX = '/epics/'
const LAST_OPENED_EPIC_KEY = 'software-factory.last-opened-epic'

/** @riviere-role ui-shell */
export interface MenuEpic {
  readonly slug: string
  readonly title: string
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
 * The epic that the menu leads back to. An epic that left the board is no longer a place that the
 * menu can go to, so a memory of it is read as no memory at all.
 * @riviere-role ui-shell
 */
export function lastOpenedEpicIn(
  epics: readonly MenuEpic[],
  lastOpenedSlug: string | undefined,
): MenuEpic | undefined {
  return epics.find((epic) => epic.slug === lastOpenedSlug)
}
