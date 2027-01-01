import { Clock } from 'lucide-react'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ExecutionBoard,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import type { ReactElement } from 'react'
import { BoardColumn, CadCard } from '../../design-system/primitives'
import { epicTitleOf, type EpicTitles } from './epic-titles'
import { runStatusSignal } from './run-status-signal'
import { originOf, readinessSignal, reasonToWait } from './ticket-to-start'
import { formatDuration } from './timeline-scale'

/** @riviere-role ui-component */
export interface ExecutionBoardItemsProps {
  readonly board: ExecutionBoard
  readonly epicTitles: EpicTitles
  readonly onOpenRun: (runId: string) => void
  readonly onOpenTicket: (issueNumber: number) => void
}

const EMPTY_TEXTS: Readonly<Record<ExecutionBoard['columns'][number]['column'], string>> = {
  queued: 'No open tickets',
  implementing: 'No ticket is being implemented',
  'ai-review': 'No pull request is in review',
  'human-review': 'No pull request waits for your review',
}

function WorkTime({ seconds }: Readonly<{ readonly seconds: number }>): ReactElement {
  return (
    <span className="flex items-center gap-1" title="How long the agents worked">
      <Clock size={14} aria-hidden="true" />
      {formatDuration(seconds)}
    </span>
  )
}

function emptyTextOf(board: ExecutionBoard, column: keyof typeof EMPTY_TEXTS): string {
  return column === 'queued' && board.issueTrackerUnavailableReason !== undefined
    ? 'The open tickets did not load'
    : EMPTY_TEXTS[column]
}

function RunCard({
  run,
  epicTitles,
  onOpen,
}: Readonly<{
  readonly run: ExecutionRunSummary
  readonly epicTitles: EpicTitles
  readonly onOpen: () => void
}>): ReactElement {
  const signal = runStatusSignal(run)
  return (
    <CadCard
      code={`#${String(run.issueNumber)}`}
      statusLabel={signal.label}
      statusTone={signal.tone}
      title={run.title ?? `Ticket #${String(run.issueNumber)}`}
      summary={epicTitleOf(epicTitles, run.epicSlug)}
      footerLeft={
        run.totalDurationSeconds === 0 ? undefined : <WorkTime seconds={run.totalDurationSeconds} />
      }
      footerRight={run.prNumber === undefined ? undefined : `Pull request #${String(run.prNumber)}`}
      onClick={onOpen}
    />
  )
}

function TicketCard({
  ticket,
  epicTitles,
  onOpen,
}: Readonly<{
  readonly ticket: TicketToBuild
  readonly epicTitles: EpicTitles
  readonly onOpen: () => void
}>): ReactElement {
  const signal = readinessSignal(ticket)
  return (
    <CadCard
      code={`#${String(ticket.issueNumber)}`}
      statusLabel={signal.label}
      statusTone={signal.tone}
      title={ticket.title}
      summary={originOf(ticket, epicTitles)}
      footerLeft={reasonToWait(ticket)}
      onClick={onOpen}
    />
  )
}

/** @riviere-role ui-component */
export function ExecutionBoardColumns({
  board,
  epicTitles,
  onOpenRun,
  onOpenTicket,
}: Readonly<ExecutionBoardItemsProps>): ReactElement {
  return (
    <div className="grid flex-1 grid-cols-[repeat(4,minmax(230px,1fr))] gap-4">
      {board.columns.map((column) => (
        <BoardColumn
          key={column.column}
          title={column.label}
          emptyText={emptyTextOf(board, column.column)}
        >
          {column.runs.map((run) => (
            <RunCard
              key={run.runId}
              run={run}
              epicTitles={epicTitles}
              onOpen={() => {
                onOpenRun(run.runId)
              }}
            />
          ))}
          {(column.column === 'queued' ? board.ticketsToBuild : []).map((ticket) => (
            <TicketCard
              key={ticket.issueNumber}
              ticket={ticket}
              epicTitles={epicTitles}
              onOpen={() => {
                onOpenTicket(ticket.issueNumber)
              }}
            />
          ))}
        </BoardColumn>
      ))}
    </div>
  )
}
