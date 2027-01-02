import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { useCallback } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useReadWhileRunning } from '../../runtime/use-read-while-running'
import { newestRunSettings } from './run-status-signal'

/** @riviere-role ui-state-hook */
export interface LoadedExecutionBoard {
  readonly board: ExecutionBoard | undefined
  /** Every run, whatever epic the board shows. */
  readonly allRuns: readonly ExecutionRunSummary[]
  /** The epics that the board can show on their own. */
  readonly epicSlugs: readonly string[]
  /** The short codes of the epics by their slugs, such as "EP-13". */
  readonly epicCodes: ReadonlyMap<string, string>
  readonly settings: RunSettings | undefined
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly retry: () => void
}

/** @riviere-role ui-state-hook */
export function useExecutionBoard(epicSlug: string | undefined): LoadedExecutionBoard {
  const { client } = useFactoryRuntime()
  const read = useCallback(async () => {
    const [allRuns, board, epics] = await Promise.all([
      client.listExecutionRuns(),
      client.getExecutionBoard(epicSlug),
      client.getAllEpicsBoard(),
    ])
    const startedEpics = [...epics.inProgress, ...epics.backlog]
    const epicSlugs = new Set([
      ...startedEpics.map((epic) => epic.slug),
      ...allRuns.flatMap((run) => (run.epicSlug === undefined ? [] : [run.epicSlug])),
    ])
    const epicCodes = new Map(
      [...startedEpics, ...epics.planning].map((epic) => [epic.slug, epic.code]),
    )
    return { allRuns, board, epicSlugs: [...epicSlugs], epicCodes }
  }, [client, epicSlug])
  const { value, loading, errorMessage, readAgain, retry } = useFactoryReading(
    read,
    'Failed to load active runs.',
  )
  const allRuns = value?.allRuns ?? []
  useReadWhileRunning(
    allRuns.some((run) => run.status === 'running'),
    readAgain,
  )

  return {
    board: value?.board,
    allRuns,
    epicSlugs: value?.epicSlugs ?? [],
    epicCodes: value?.epicCodes ?? new Map(),
    settings: newestRunSettings(allRuns),
    loading,
    errorMessage,
    retry,
  }
}
