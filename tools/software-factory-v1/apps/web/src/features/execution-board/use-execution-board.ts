import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { useCallback } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useReadWhileRunning } from '../../runtime/use-read-while-running'
import { epicTitlesOn, type EpicTitles } from './epic-titles'
import { newestRunSettings } from './run-status-signal'

const NO_TITLES: EpicTitles = new Map()

/** @riviere-role ui-state-hook */
export interface LoadedExecutionBoard {
  readonly board: ExecutionBoard | undefined
  /** Every run, whatever epic the board shows. */
  readonly allRuns: readonly ExecutionRunSummary[]
  /** The epics that the board can show on their own. */
  readonly epicSlugs: readonly string[]
  readonly epicTitles: EpicTitles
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
    const epicSlugs = new Set([
      ...[...epics.inProgress, ...epics.backlog].map((epic) => epic.slug),
      ...allRuns.flatMap((run) => (run.epicSlug === undefined ? [] : [run.epicSlug])),
    ])
    return { allRuns, board, epicSlugs: [...epicSlugs], epicTitles: epicTitlesOn(epics) }
  }, [client, epicSlug])
  const { value, loading, errorMessage, readAgain, retry } = useFactoryReading(
    read,
    'The tickets did not load.',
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
    epicTitles: value?.epicTitles ?? NO_TITLES,
    settings: newestRunSettings(allRuns),
    loading,
    errorMessage,
    retry,
  }
}
