import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { useEffect, useState } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useRunningTimeTick } from '../../runtime/use-running-time-tick'
import { newestRunSettings } from './run-status-signal'

/** @riviere-role ui-state-hook */
export interface LoadedExecutionBoard {
  readonly board: ExecutionBoard | undefined
  /** Every run, whatever epic the board shows. */
  readonly allRuns: readonly ExecutionRunSummary[]
  /** The epics that the board can show on their own. */
  readonly epicSlugs: readonly string[]
  readonly settings: RunSettings | undefined
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly retry: () => void
}

/** @riviere-role ui-state-hook */
export function useExecutionBoard(epicSlug: string | undefined): LoadedExecutionBoard {
  const { client, refreshTick, reportFailedRead, markServerOnline } = useFactoryRuntime()
  const [board, setBoard] = useState<ExecutionBoard | undefined>(undefined)
  const [allRuns, setAllRuns] = useState<readonly ExecutionRunSummary[]>([])
  const [epicSlugs, setEpicSlugs] = useState<readonly string[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)
  const runningTimeTick = useRunningTimeTick(allRuns.some((run) => run.status === 'running'))
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)

  useEffect(() => {
    const tracker = { cancelled: false }
    setLoading(true)
    void Promise.all([
      client.listExecutionRuns(),
      client.getExecutionBoard(epicSlug),
      client.getAllEpicsBoard(),
    ])
      .then(([runs, loadedBoard, epics]) => {
        if (tracker.cancelled) {
          return
        }
        setAllRuns(runs)
        setBoard(loadedBoard)
        setEpicSlugs(
          Array.from(
            new Set([
              ...[...epics.inProgress, ...epics.backlog].map((epic) => epic.slug),
              ...runs.flatMap((run) => (run.epicSlug === undefined ? [] : [run.epicSlug])),
            ]),
          ),
        )
        setErrorMessage(undefined)
        markServerOnline()
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(error instanceof Error ? error.message : 'Failed to load active runs.')
          reportFailedRead(error)
        }
      })
      .finally(() => {
        if (!tracker.cancelled) {
          setLoading(false)
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [
    client,
    epicSlug,
    reportFailedRead,
    markServerOnline,
    refreshTick,
    reloadTick,
    runningTimeTick,
  ])

  return {
    board,
    allRuns,
    epicSlugs,
    settings: newestRunSettings(allRuns),
    loading,
    errorMessage,
    retry: () => {
      setReloadTick((previous) => previous + 1)
    },
  }
}
