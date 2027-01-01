import { useCallback } from 'react'
import { useFactoryRuntime } from '../runtime/factory-context'
import { useFactoryReading } from '../runtime/use-factory-reading'
import type { MenuEpic } from './last-opened-epic'

/** @riviere-role ui-shell */
export interface ShellCounts {
  readonly inboxCount: number
  readonly epics: readonly MenuEpic[]
}

/**
 * @riviere-role ui-shell
 * The number on the inbox and the epics that the menu can open. Undefined until they are known.
 */
export function useShellCounts(): ShellCounts | undefined {
  const { client } = useFactoryRuntime()
  const read = useCallback(async (): Promise<ShellCounts> => {
    const [allEpics, shipped, inbox] = await Promise.all([
      client.getAllEpicsBoard(),
      client.getShippedArchive(),
      client.getInbox(),
    ])
    const epics = [
      ...allEpics.planning,
      ...allEpics.backlog,
      ...allEpics.inProgress,
      ...shipped.epics,
    ]
    return {
      inboxCount: inbox.items.length,
      epics: epics.map((epic) => ({ slug: epic.slug, title: epic.title })),
    }
  }, [client])
  return useFactoryReading(read, 'The number on the inbox did not load.').value
}
