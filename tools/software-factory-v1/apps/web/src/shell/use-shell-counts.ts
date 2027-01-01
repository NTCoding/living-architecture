import { useCallback } from 'react'
import { useFactoryRuntime } from '../runtime/factory-context'
import { useFactoryReading } from '../runtime/use-factory-reading'
import type { RailEpic } from './epic-rail'

/** @riviere-role ui-shell */
export interface ShellCounts {
  readonly allEpicsCount: number
  readonly planningCount: number
  readonly inProgressCount: number
  readonly shippedCount: number
  readonly inboxUnreadCount: number
  readonly epics: readonly RailEpic[]
}

/**
 * @riviere-role ui-shell
 * The numbers in the menu and the epics that the menu can open. Undefined until they are known.
 */
export function useShellCounts(): ShellCounts | undefined {
  const { client } = useFactoryRuntime()
  const read = useCallback(async (): Promise<ShellCounts> => {
    const [allEpics, runs, shipped, inbox] = await Promise.all([
      client.getAllEpicsBoard(),
      client.listExecutionRuns(),
      client.getShippedArchive(),
      client.getInbox(),
    ])
    const boardEpics = [...allEpics.planning, ...allEpics.backlog, ...allEpics.inProgress]
    return {
      allEpicsCount: boardEpics.length,
      planningCount: allEpics.planning.length,
      inProgressCount: runs.filter(
        (run) => run.boardColumn !== 'queued' && run.issueClosed !== true,
      ).length,
      shippedCount: shipped.epics.length,
      inboxUnreadCount: inbox.unreadCount,
      epics: boardEpics.map((epic) => ({ slug: epic.slug, updatedAt: epic.updatedAt })),
    }
  }, [client])
  return useFactoryReading(read, 'Unable to load the numbers of the menu.').value
}
