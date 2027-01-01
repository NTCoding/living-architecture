import type {
  ExecutionBoard,
  ExecutionBoardColumnGroup,
} from '@software-factory/kanban-boards-published-language'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  SegmentedControl,
} from '../../design-system/primitives'
import { RunCard, RunRow } from './run-card'
import { TicketToBuildCard, TicketToBuildRow } from './ticket-to-build-card'
import { useExecutionBoard, type LoadedExecutionBoard } from './use-execution-board'

type ExecutionViewMode = 'board' | 'list'

const COLUMN_ACCENT_BY_KEY: Readonly<Record<ExecutionBoardColumnGroup['column'], string>> = {
  queued: 'border-b-[var(--cad-navy)]',
  implementing: 'border-b-[var(--cad-blue)]',
  'ai-review': 'border-b-[var(--cad-crimson)]',
  'human-review': 'border-b-[var(--cad-teal)]',
}

interface OpenBoardItem {
  readonly onOpenRun: (runId: string) => void
  readonly onOpenTicket: (issueNumber: number) => void
}

function ExecutionBoardColumns({
  board,
  epicCodes,
  onOpenRun,
  onOpenTicket,
}: Readonly<
  OpenBoardItem & {
    readonly board: ExecutionBoard
    readonly epicCodes: ReadonlyMap<string, string>
  }
>): ReactElement {
  const columns = board.columns.map((column) => ({
    ...column,
    tickets: column.column === 'queued' ? board.ticketsToBuild : [],
  }))
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
      {columns.map((column) => (
        <section
          key={column.column}
          aria-label={column.label}
          className="cad-glass-panel space-y-2.5 p-3"
        >
          <div
            className={`flex items-center justify-between border-b-2 pb-2 font-mono text-[11px] font-semibold uppercase ${COLUMN_ACCENT_BY_KEY[column.column]}`}
          >
            <span>{column.label}</span>
            <span>{String(column.runs.length + column.tickets.length)}</span>
          </div>
          {column.runs.length + column.tickets.length === 0 ? (
            <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
              Nothing here
            </div>
          ) : (
            <div className="space-y-2">
              {column.runs.map((run) => (
                <RunCard key={run.runId} run={run} epicCodes={epicCodes} onOpenRun={onOpenRun} />
              ))}
              {column.tickets.map((ticket) => (
                <TicketToBuildCard key={ticket.issueNumber} ticket={ticket} onOpen={onOpenTicket} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

function ListSection({
  title,
  count,
  children,
}: Readonly<{
  readonly title: string
  readonly count: number
  readonly children: ReactNode
}>): ReactElement {
  return (
    <div className="overflow-hidden rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] shadow-xs">
      <div className="flex items-center justify-between border-b border-[var(--cad-line-soft)] bg-[var(--cad-glass)] px-3.5 py-2 font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase">
        <span>{title}</span>
        <span>{String(count)}</span>
      </div>
      <div className="divide-y divide-[var(--cad-line-soft)]">{children}</div>
    </div>
  )
}

function ExecutionBoardList({
  board,
  epicCodes,
  onOpenRun,
  onOpenTicket,
}: Readonly<
  OpenBoardItem & {
    readonly board: ExecutionBoard
    readonly epicCodes: ReadonlyMap<string, string>
  }
>): ReactElement {
  const rows = board.columns.flatMap((column) =>
    column.runs.map((run) => ({ run, columnLabel: column.label })),
  )
  const rowsThatNeedAttentionFirst = [
    ...rows.filter(({ run }) => run.status === 'suspended'),
    ...rows.filter(({ run }) => run.status !== 'suspended'),
  ]
  return (
    <div className="space-y-3">
      <ListSection title="Started" count={rows.length}>
        {rowsThatNeedAttentionFirst.map(({ run, columnLabel }) => (
          <RunRow
            key={run.runId}
            run={run}
            columnLabel={columnLabel}
            epicCodes={epicCodes}
            onOpenRun={onOpenRun}
          />
        ))}
      </ListSection>
      <ListSection title="Queued" count={board.ticketsToBuild.length}>
        {board.ticketsToBuild.map((ticket) => (
          <TicketToBuildRow key={ticket.issueNumber} ticket={ticket} onOpen={onOpenTicket} />
        ))}
      </ListSection>
    </div>
  )
}

function ExecutionBoardItems({
  viewMode,
  board,
  epicCodes,
  onOpenRun,
  onOpenTicket,
}: Readonly<
  OpenBoardItem & {
    readonly viewMode: ExecutionViewMode
    readonly board: ExecutionBoard
    readonly epicCodes: ReadonlyMap<string, string>
  }
>): ReactElement {
  if (viewMode === 'board') {
    return (
      <ExecutionBoardColumns
        board={board}
        epicCodes={epicCodes}
        onOpenRun={onOpenRun}
        onOpenTicket={onOpenTicket}
      />
    )
  }
  return (
    <ExecutionBoardList
      board={board}
      epicCodes={epicCodes}
      onOpenRun={onOpenRun}
      onOpenTicket={onOpenTicket}
    />
  )
}

function EpicFilter({
  epicSlugs,
  selectedSlug,
  onChange,
}: Readonly<{
  readonly epicSlugs: readonly string[]
  readonly selectedSlug: string | undefined
  readonly onChange: (nextSlug: string) => void
}>): ReactElement {
  return (
    <select
      aria-label="Filter by epic"
      value={selectedSlug ?? ''}
      onChange={(event) => {
        onChange(event.target.value)
      }}
      className="h-[30px] rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2.5 font-mono text-[11px] text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
    >
      <option value="">All Epics ({String(epicSlugs.length)})</option>
      {epicSlugs.map((slug) => (
        <option key={slug} value={slug}>
          {slug}
        </option>
      ))}
    </select>
  )
}

function isEmptyBoard(board: ExecutionBoard): boolean {
  return (
    board.ticketsToBuild.length === 0 && board.columns.every((column) => column.runs.length === 0)
  )
}

function BoardLoadStatus({
  loaded,
  empty,
}: Readonly<{
  readonly loaded: LoadedExecutionBoard
  readonly empty: boolean
}>): ReactElement | null {
  if (loaded.errorMessage !== undefined) {
    return (
      <ErrorNotice
        title="In Progress failed to load"
        message={loaded.errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={loaded.retry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (loaded.board?.issueTrackerUnavailableReason !== undefined) {
    return (
      <ErrorNotice
        severity="warning"
        title="GitHub gives no answer"
        message={`Your open tickets are missing, and a finished ticket can still be here. ${loaded.board.issueTrackerUnavailableReason}`}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={loaded.retry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (!empty) {
    return null
  }
  if (loaded.loading) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          LOADING ACTIVE WORKFLOW RUNS…
        </span>
      </GlassPanel>
    )
  }
  return (
    <EmptyState
      title="No tickets to build"
      description="Finish the planning of an epic or clear the epic filter to see tickets here."
    />
  )
}

function pageOfRun(runId: string): string {
  return `/in-progress/${encodeURIComponent(runId)}`
}

function pageOfQueuedTicket(issueNumber: number): string {
  return `/in-progress/queued/${String(issueNumber)}`
}

/** The page of the ticket that a link to the board names with its issue number. */
function pageOfIssue(
  issueNumber: number | undefined,
  { allRuns, board }: LoadedExecutionBoard,
): string | undefined {
  const run = allRuns.find((candidate) => candidate.issueNumber === issueNumber)
  if (run !== undefined) {
    return pageOfRun(run.runId)
  }
  const ticket = board?.ticketsToBuild.find((candidate) => candidate.issueNumber === issueNumber)
  return ticket === undefined ? undefined : pageOfQueuedTicket(ticket.issueNumber)
}

/** @riviere-role ui-page */
export function ExecutionBoardPage(): ReactElement {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<ExecutionViewMode>('board')

  const epicFilter = searchParams.get('epic') ?? undefined
  const issueParam = searchParams.get('issue')
  const selectedIssue = issueParam === null ? undefined : Number(issueParam)
  const loaded = useExecutionBoard(epicFilter)
  const { board } = loaded
  const selectedPage = pageOfIssue(selectedIssue, loaded)

  useEffect(() => {
    if (selectedPage !== undefined) {
      void navigate(selectedPage, { replace: true })
    }
  }, [navigate, selectedPage])

  function filterByEpic(slug: string): void {
    setSearchParams(slug === '' ? {} : { epic: slug })
  }

  const shownBoard = board === undefined || isEmptyBoard(board) ? undefined : board

  return (
    <div className="space-y-4">
      <GlassPanel padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            In Progress
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <EpicFilter
              epicSlugs={loaded.epicSlugs}
              selectedSlug={epicFilter}
              onChange={filterByEpic}
            />
            <SegmentedControl
              ariaLabel="Execution view mode"
              options={[
                { value: 'board', label: 'BOARD' },
                { value: 'list', label: 'LIST' },
              ]}
              value={viewMode}
              onValueChange={setViewMode}
            />
          </div>
        </div>
      </GlassPanel>

      <BoardLoadStatus loaded={loaded} empty={shownBoard === undefined} />

      {shownBoard === undefined ? null : (
        <ExecutionBoardItems
          viewMode={viewMode}
          board={shownBoard}
          epicCodes={loaded.epicCodes}
          onOpenRun={(runId) => {
            void navigate(pageOfRun(runId))
          }}
          onOpenTicket={(issueNumber) => {
            void navigate(pageOfQueuedTicket(issueNumber))
          }}
        />
      )}
    </div>
  )
}
