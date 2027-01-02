import type {
  ExecutionRunSummary,
  RunSettings,
} from '@software-factory/execution-telemetry-published-language'
import type { TicketToBuild } from '@software-factory/kanban-boards-published-language'
import { useCallback } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'
import { newestRunSettings } from './run-status-signal'

/** @riviere-role ui-state-hook */
export interface LoadedQueuedTicket {
  readonly ticket: TicketToBuild | undefined
  /** The run of the ticket, as soon as somebody started it. */
  readonly run: ExecutionRunSummary | undefined
  readonly settings: RunSettings | undefined
  readonly loading: boolean
  readonly errorMessage: string | undefined
  readonly retry: () => void
}

/** @riviere-role ui-state-hook */
export function useQueuedTicket(issueNumber: number): LoadedQueuedTicket {
  const { client } = useFactoryRuntime()
  const read = useCallback(async () => {
    const [runs, board] = await Promise.all([
      client.listExecutionRuns(),
      client.getExecutionBoard(),
    ])
    return { runs, tickets: board.ticketsToBuild }
  }, [client])
  const { value, loading, errorMessage, retry } = useFactoryReading(
    read,
    'Unable to load the ticket.',
  )
  const runs = value?.runs ?? []
  return {
    ticket: value?.tickets.find((ticket) => ticket.issueNumber === issueNumber),
    run: runs.find((run) => run.issueNumber === issueNumber),
    settings: newestRunSettings(runs),
    loading,
    errorMessage,
    retry,
  }
}
