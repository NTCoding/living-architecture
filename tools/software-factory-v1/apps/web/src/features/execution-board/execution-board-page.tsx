import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ExecutionBoard,
  ExecutionBoardColumnGroup,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Button,
  CadCard,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  SegmentedControl,
  StatusSignal,
} from '../../design-system/primitives'
import { runStatusSignal } from './run-status-signal'
import { SelectedTicket } from './selected-ticket'
import { TicketToBuildCard, TicketToBuildRow } from './ticket-to-build-card'
import { formatDuration } from './timeline-scale'
import { useExecutionBoard, type LoadedExecutionBoard } from './use-execution-board'

type ExecutionViewMode = 'board' | 'list'

const COLUMN_ACCENT_BY_KEY: Readonly<Record<ExecutionBoardColumnGroup['column'], string>> = {
  queued: 'border-b-[var(--cad-navy)]',
  implementing: 'border-b-[var(--cad-blue)]',
  'ai-review': 'border-b-[var(--cad-crimson)]',
  'human-review': 'border-b-[var(--cad-teal)]',
}

const COLUMN_LABEL_BY_KEY: Readonly<Record<ExecutionBoardColumnGroup['column'], string>> = {
  queued: 'Queued',
  implementing: 'Implementing',
  'ai-review': 'AI Review',
  'human-review': 'Human Review',
}

interface OpenBoardItem {
  readonly onOpenRun: (runId: string) => void
  readonly onOpenTicket: (issueNumber: number) => void
}

function epicCodeOf(
  epicSlug: string | undefined,
  epicCodes: ReadonlyMap<string, string>,
): string | undefined {
  return epicSlug === undefined ? undefined : (epicCodes.get(epicSlug) ?? epicSlug)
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
                <CadCard
                  key={run.runId}
                  code={`#${String(run.issueNumber)} · ${epicCodeOf(run.epicSlug, epicCodes) ?? 'no epic yet'}`}
                  statusLabel={runStatusSignal(run).label}
                  statusTone={runStatusSignal(run).tone}
                  title={run.title ?? run.runId}
                  footerLeft={run.prNumber === undefined ? 'No PR' : `PR #${String(run.prNumber)}`}
                  footerRight="Details →"
                  onClick={() => {
                    onOpenRun(run.runId)
                  }}
                />
              ))}
              {column.tickets.map((ticket) => (
                <TicketToBuildCard
                  key={ticket.issueNumber}
                  ticket={ticket}
                  epicCode={epicCodeOf(ticket.epicSlug, epicCodes)}
                  onOpen={onOpenTicket}
                />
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
  readonly count: string
  readonly children: ReactNode
}>): ReactElement {
  return (
    <div className="overflow-hidden rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] shadow-xs">
      <div className="flex items-center justify-between border-b border-[var(--cad-line-soft)] bg-[var(--cad-glass)] px-3.5 py-2 font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase">
        <span>{title}</span>
        <span>{count}</span>
      </div>
      <div className="divide-y divide-[var(--cad-line-soft)]">{children}</div>
    </div>
  )
}

function ExecutionBoardList({
  runs,
  tickets,
  onOpenRun,
  onOpenTicket,
}: Readonly<
  OpenBoardItem & {
    readonly runs: readonly ExecutionRunSummary[]
    readonly tickets: readonly TicketToBuild[]
  }
>): ReactElement {
  return (
    <div className="space-y-3">
      <ListSection title="Active & Recent Runs" count={`${String(runs.length)} runs`}>
        {runs.map((run) => (
          <button
            key={run.runId}
            type="button"
            data-testid={`list-run-${String(run.issueNumber)}`}
            onClick={() => {
              onOpenRun(run.runId)
            }}
            className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/90"
          >
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
              <span className="font-mono text-[11px] font-bold text-[var(--cad-blue-ink)]">
                #{String(run.issueNumber)}
              </span>
              <span className="font-head text-[13.5px] font-bold text-[var(--cad-ink)]">
                {run.title ?? run.runId}
              </span>
              {run.epicSlug === undefined ? null : (
                <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                  {run.epicSlug}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 font-mono text-[10.5px]">
              <span className="text-[var(--cad-ink-2)]">
                {COLUMN_LABEL_BY_KEY[run.boardColumn]}
              </span>
              <span className="text-[var(--cad-ink-2)]">
                {formatDuration(run.totalDurationSeconds)}
              </span>
              <StatusSignal {...runStatusSignal(run)} />
              <span className="text-[var(--cad-blue-ink)]">Details →</span>
            </div>
          </button>
        ))}
      </ListSection>
      <ListSection title="Tickets to build" count={`${String(tickets.length)} tickets`}>
        {tickets.map((ticket) => (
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
      runs={board.columns.flatMap((column) => column.runs)}
      tickets={board.ticketsToBuild}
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

/** @riviere-role ui-page */
export function ExecutionBoardPage(): ReactElement {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<ExecutionViewMode>('board')
  const [startNotice, setStartNotice] = useState<string | undefined>(undefined)

  const epicFilter = searchParams.get('epic') ?? undefined
  const issueParam = searchParams.get('issue')
  const selectedIssue = issueParam === null ? undefined : Number(issueParam)
  const loaded = useExecutionBoard(epicFilter)
  const { board } = loaded
  const selectedRunId = loaded.allRuns.find((run) => run.issueNumber === selectedIssue)?.runId

  useEffect(() => {
    if (selectedRunId !== undefined) {
      void navigate(`/in-progress/${encodeURIComponent(selectedRunId)}`, { replace: true })
    }
  }, [navigate, selectedRunId])

  function changeParameter(name: 'epic' | 'issue', value: string): void {
    const nextParams = new URLSearchParams(searchParams)
    if (value === '') {
      nextParams.delete(name)
    } else {
      nextParams.set(name, value)
    }
    setSearchParams(nextParams)
  }

  function openRunDetails(runId: string): void {
    void navigate(`/in-progress/${encodeURIComponent(runId)}`)
  }

  const shownBoard = board === undefined || isEmptyBoard(board) ? undefined : board
  const selectedTicket = shownBoard?.ticketsToBuild.find(
    (ticket) => ticket.issueNumber === selectedIssue,
  )

  return (
    <div className="space-y-4">
      <GlassPanel padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
              In Progress
            </h1>
            <p className="text-[12.5px] text-[var(--cad-ink)]">
              Start your open tickets and follow the factory while it builds them.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <EpicFilter
              epicSlugs={loaded.epicSlugs}
              selectedSlug={epicFilter}
              onChange={(slug) => {
                changeParameter('epic', slug)
              }}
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

      {startNotice === undefined ? null : (
        <ErrorNotice severity="warning" title="The run started" message={startNotice} />
      )}

      {selectedTicket === undefined ? null : (
        <SelectedTicket
          key={selectedTicket.issueNumber}
          ticket={selectedTicket}
          settings={loaded.settings}
          onClose={(notice) => {
            setStartNotice(notice)
            changeParameter('issue', '')
          }}
        />
      )}

      <BoardLoadStatus loaded={loaded} empty={shownBoard === undefined} />

      {shownBoard === undefined ? null : (
        <ExecutionBoardItems
          viewMode={viewMode}
          board={shownBoard}
          epicCodes={loaded.epicCodes}
          onOpenRun={openRunDetails}
          onOpenTicket={(issueNumber) => {
            changeParameter('issue', String(issueNumber))
          }}
        />
      )}
    </div>
  )
}
