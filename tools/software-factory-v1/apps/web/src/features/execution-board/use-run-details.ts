import {
  RunId,
  type ExecutionRunSummary,
  type RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import { useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { useReadWhileRunning } from '../../runtime/use-read-while-running'
import { newestRunSettings } from './run-status-signal'

/** @riviere-role ui-state-hook */
export interface LoadedRunDetails {
  /** Undefined when the run log has no such run. */
  readonly run: ExecutionRunSummary | undefined
  readonly settings: RunSettings | undefined
  readonly epic: { readonly slug: string; readonly title: string } | undefined
  /** True until the run is known, and while the page moves to the newest run of the issue. */
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly retry: () => void
}

function epicOf(
  board: AllEpicsBoard | undefined,
  epicSlug: string | undefined,
): LoadedRunDetails['epic'] {
  if (board === undefined || epicSlug === undefined) {
    return undefined
  }
  const cards = [...board.planning, ...board.backlog, ...board.inProgress]
  const card = cards.find((candidate) => candidate.slug === epicSlug)
  return { slug: epicSlug, title: card?.title ?? epicSlug }
}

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
    return { runs, board }
  }, [client])
  const { value, loading, errorMessage, readAgain, retry } = useFactoryReading(
    read,
    'Unable to load run details.',
  )
  const runs = value?.runs ?? []
  const run = runs.find((candidate) => candidate.runId === runId)
  const newerRunId = run === undefined ? newestRunForSameIssue(runs, runId)?.runId : undefined
  useReadWhileRunning(run?.status === 'running' || run?.status === 'queued', readAgain)

  useEffect(() => {
    if (newerRunId !== undefined) {
      void navigate(`/in-progress/${encodeURIComponent(newerRunId)}`, { replace: true })
    }
  }, [navigate, newerRunId])

  return {
    run,
    settings: newestRunSettings(runs),
    epic: epicOf(value?.board, run?.epicSlug),
    loading: loading || newerRunId !== undefined,
    errorMessage,
    retry,
  }
}
