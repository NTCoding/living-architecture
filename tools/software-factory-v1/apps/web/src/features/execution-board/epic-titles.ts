import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'

/** @riviere-role ui-state-hook */
export type EpicTitles = ReadonlyMap<string, string>

/** @riviere-role ui-state-hook */
export function epicTitlesOn(board: AllEpicsBoard): EpicTitles {
  return new Map(
    [...board.planning, ...board.backlog, ...board.inProgress].map((epic) => [
      epic.slug,
      epic.title,
    ]),
  )
}

/**
 * A ticket can stand alone. A shipped epic is on no board, so its title is read from its slug.
 * @riviere-role ui-state-hook
 */
export function epicTitleOf(titles: EpicTitles, epicSlug: string | undefined): string {
  if (epicSlug === undefined) {
    return 'No epic'
  }
  const words = epicSlug.replaceAll('-', ' ')
  return titles.get(epicSlug) ?? `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}
