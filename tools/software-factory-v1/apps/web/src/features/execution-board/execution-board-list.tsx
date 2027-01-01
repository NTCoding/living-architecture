import type { ReactElement } from 'react'
import { DataTable, InlineCode, StatusSignal } from '../../design-system/primitives'
import { epicTitleOf } from './epic-titles'
import type { ExecutionBoardItemsProps } from './execution-board-columns'
import { runStatusSignal } from './run-status-signal'
import { originOf, readinessSignal, reasonToWait } from './ticket-to-start'
import { formatDuration } from './timeline-scale'

const RUN_COLUMNS = [
  { id: 'number', label: 'Number', width: '11%' },
  { id: 'title', label: 'Ticket', width: '31%' },
  { id: 'epic', label: 'Epic', width: '18%' },
  { id: 'status', label: 'Status', width: '18%' },
  { id: 'step', label: 'Step', width: '12%' },
  { id: 'time', label: 'Time', numeric: true, width: '10%' },
]

const TICKET_COLUMNS = [
  { id: 'number', label: 'Number', width: '11%' },
  { id: 'title', label: 'Ticket', width: '31%' },
  { id: 'epic', label: 'Epic', width: '18%' },
  { id: 'readiness', label: 'Status', width: '18%' },
  { id: 'reason', label: 'Reason to wait', width: '22%' },
]

/** @riviere-role ui-component */
export function ExecutionBoardList({
  board,
  epicTitles,
  onOpenRun,
  onOpenTicket,
}: Readonly<ExecutionBoardItemsProps>): ReactElement {
  const startedTickets = board.columns.flatMap((column) =>
    column.runs.map((run) => ({ run, step: column.label })),
  )
  return (
    <>
      {startedTickets.length === 0 ? null : (
        <DataTable
          title="Tickets that you started"
          columns={RUN_COLUMNS}
          rows={startedTickets.map(({ run, step }) => ({
            key: run.runId,
            onOpen: () => {
              onOpenRun(run.runId)
            },
            cells: {
              number: `#${String(run.issueNumber)}`,
              title: <InlineCode text={run.title ?? 'No title'} />,
              epic: epicTitleOf(epicTitles, run.epicSlug),
              step,
              status: <StatusSignal {...runStatusSignal(run)} />,
              time: formatDuration(run.totalDurationSeconds),
            },
          }))}
        />
      )}
      {board.ticketsToBuild.length === 0 ? null : (
        <DataTable
          title="Tickets that are not started"
          columns={TICKET_COLUMNS}
          rows={board.ticketsToBuild.map((ticket) => ({
            key: String(ticket.issueNumber),
            onOpen: () => {
              onOpenTicket(ticket.issueNumber)
            },
            cells: {
              number: `#${String(ticket.issueNumber)}`,
              title: <InlineCode text={ticket.title} />,
              epic: originOf(ticket, epicTitles),
              readiness: <StatusSignal {...readinessSignal(ticket)} />,
              reason: reasonToWait(ticket) ?? '–',
            },
          }))}
        />
      )}
    </>
  )
}
