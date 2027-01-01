import {
  RunId,
  type ExecutionRunSummary,
  type RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import { useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useReadWhileRunning } from '../../runtime/use-read-while-running'
import { epicTitlesOn, type EpicTitles } from './epic-titles'
import { newestRunSettings } from './run-status-signal'

/** @riviere-role ui-state-hook */
export interface LoadedRunDetails {
  /** Undefined when the run log has no such run. */
  readonly run: ExecutionRunSummary | undefined
  readonly settings: RunSettings | undefined
  readonly epicTitles: EpicTitles
  /** True until the run is known, and while the page moves to the newest run of the issue. */
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly retry: () => void
}

const NO_TITLES: EpicTitles = new Map()

/** The factory lists only the newest run of an issue, so the address of an earlier run leads to it. */
function newestRunForSameIssue(
  runs: readonly ExecutionRunSummary[],
  runId: string | undefined,
): ExecutionRunSummary | undefined {
  const issueNumber = runId === undefined ? undefined : RunId.parse(runId).issueNumber()
  return runs.find((run) => run.issueNumber === issueNumber)
}

/** @riviere-role ui-state-hook */
export function useRunDetails(runId: string | undefined): LoadedRunDetails {
  const { client } = useFactoryRuntime()
  const navigate = useNavigate()
  const read = useCallback(async () => {
    const [runs, board] = await Promise.all([client.listExecutionRuns(), client.getAllEpicsBoard()])
    return { runs, epicTitles: epicTitlesOn(board) }
  }, [client])
  const { value, loading, errorMessage, readAgain, retry } = useFactoryReading(
    read,
    'The ticket did not load.',
  )
  const runs = value?.runs ?? []
  const run = runs.find((candidate) => candidate.runId === runId)
  const newerRunId = run === undefined ? newestRunForSameIssue(runs, runId)?.runId : undefined
  useReadWhileRunning(run?.status === 'running', readAgain)

  useEffect(() => {
    if (newerRunId !== undefined) {
      void navigate(`/in-progress/${encodeURIComponent(newerRunId)}`, { replace: true })
    }
  }, [navigate, newerRunId])

  return {
    run,
    settings: newestRunSettings(runs),
    epicTitles: value?.epicTitles ?? NO_TITLES,
    loading: loading || newerRunId !== undefined,
    errorMessage,
    retry,
  }
}
