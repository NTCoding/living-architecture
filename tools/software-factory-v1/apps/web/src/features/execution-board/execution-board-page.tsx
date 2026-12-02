import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ExecutionBoard,
  ExecutionBoardColumnGroup,
} from '@software-factory/kanban-boards-published-language'
import { Fragment, useEffect, useState, type ReactElement } from 'react'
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
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { formatDuration } from './timeline-scale'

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

function resolveRunTone(run: ExecutionRunSummary): SignalTone {
  if (run.status === 'suspended' || run.status === 'failed' || run.hasAnomaly) {
    return 'crimson'
  }
  if (run.status === 'completed') {
    return 'teal'
  }
  return 'cobalt'
}

function resolveRunStatusLabel(run: ExecutionRunSummary): string {
  if (run.status === 'suspended') {
    return 'SUSPENDED'
  }
  if (run.hasAnomaly) {
    return 'ANOMALY'
  }
  return run.status.toUpperCase()
}

function ExecutionBoardColumns({
  board,
  onOpenRun,
}: Readonly<{
  readonly board: ExecutionBoard | undefined
  readonly onOpenRun: (runId: string) => void
}>): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
      {(board?.columns ?? []).map((column) => (
        <section
          key={column.column}
          aria-label={column.label}
          className="cad-glass-panel space-y-2.5 p-3"
        >
          <div
            className={`flex items-center justify-between border-b-2 pb-2 font-mono text-[11px] font-semibold uppercase ${COLUMN_ACCENT_BY_KEY[column.column]}`}
          >
            <span>{column.label}</span>
            <span>{String(column.runs.length)}</span>
          </div>
          {column.runs.length === 0 ? (
            <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
              0 runs
            </div>
          ) : (
            <div className="space-y-2">
              {column.runs.map((run) => (
                <CadCard
                  key={run.runId}
                  code={`#${String(run.issueNumber)} · ${run.epicSlug ?? 'no epic yet'}`}
                  statusLabel={resolveRunStatusLabel(run)}
                  statusTone={resolveRunTone(run)}
                  title={run.title ?? run.runId}
                  footerLeft={run.prNumber === undefined ? 'No PR' : `PR #${String(run.prNumber)}`}
                  footerRight="Details →"
                  onClick={() => {
                    onOpenRun(run.runId)
                  }}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

function CollapsedRunList({
  runs,
  onOpenRun,
}: Readonly<{
  readonly runs: readonly ExecutionRunSummary[]
  readonly onOpenRun: (runId: string) => void
}>): ReactElement {
  return (
    <div className="overflow-hidden rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] shadow-xs">
      <div className="flex items-center justify-between border-b border-[var(--cad-line-soft)] bg-[var(--cad-glass)] px-3.5 py-2 font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase">
        <span>Active &amp; Recent Runs</span>
        <span>{String(runs.length)} runs</span>
      </div>
      <div className="divide-y divide-[var(--cad-line-soft)]">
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
              <StatusSignal label={resolveRunStatusLabel(run)} tone={resolveRunTone(run)} />
              <span className="text-[var(--cad-blue-ink)]">Details →</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

function renderRunsView(
  runs: readonly ExecutionRunSummary[],
  board: ExecutionBoard | undefined,
  viewMode: ExecutionViewMode,
  onOpenRun: (runId: string) => void,
): ReactElement {
  if (runs.length === 0) {
    return <Fragment />
  }
  if (viewMode === 'board') {
    return <ExecutionBoardColumns board={board} onOpenRun={onOpenRun} />
  }
  return <CollapsedRunList runs={runs} onOpenRun={onOpenRun} />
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

/** @riviere-role ui-page */
export function ExecutionBoardPage(): ReactElement {
  const { client, refreshTick, markServerOffline, markServerOnline } = useFactoryRuntime()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<ExecutionViewMode>('board')
  const [runs, setRuns] = useState<readonly ExecutionRunSummary[]>([])
  const [board, setBoard] = useState<ExecutionBoard | undefined>(undefined)
  const [allEpicSlugs, setAllEpicSlugs] = useState<readonly string[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)

  const epicFilter = searchParams.get('epic') ?? undefined
  const issueParam = searchParams.get('issue')
  const deepLinkIssueNumber = issueParam === null ? undefined : Number(issueParam)

  useEffect(() => {
    const tracker = { cancelled: false }
    setLoading(true)
    void Promise.all([
      client.listExecutionRuns(),
      client.getExecutionBoard(epicFilter),
      client.listExecutionRuns(epicFilter),
    ])
      .then(([allRuns, loadedBoard, filteredRuns]) => {
        if (tracker.cancelled) {
          return
        }
        setAllEpicSlugs(
          Array.from(
            new Set(allRuns.flatMap((run) => (run.epicSlug === undefined ? [] : [run.epicSlug]))),
          ),
        )
        setBoard(loadedBoard)
        setRuns(filteredRuns)
        setErrorMessage(undefined)
        markServerOnline()
        if (deepLinkIssueNumber !== undefined) {
          const matched = allRuns.find((run) => run.issueNumber === deepLinkIssueNumber)
          if (matched !== undefined) {
            void navigate(`/in-progress/${encodeURIComponent(matched.runId)}`, { replace: true })
          }
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(error instanceof Error ? error.message : 'Failed to load active runs.')
          markServerOffline()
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
    deepLinkIssueNumber,
    epicFilter,
    markServerOffline,
    markServerOnline,
    navigate,
    refreshTick,
    reloadTick,
  ])

  function handleEpicFilterChange(nextSlug: string): void {
    const nextParams = new URLSearchParams(searchParams)
    if (nextSlug === '') {
      nextParams.delete('epic')
    } else {
      nextParams.set('epic', nextSlug)
    }
    setSearchParams(nextParams)
  }

  function openRunDetails(runId: string): void {
    void navigate(`/in-progress/${encodeURIComponent(runId)}`)
  }

  return (
    <div className="space-y-4">
      <GlassPanel padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
              In Progress
            </h1>
            <p className="text-[12.5px] text-[var(--cad-ink)]">
              Track automated implementation runs across your open tickets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <EpicFilter
              epicSlugs={allEpicSlugs}
              selectedSlug={epicFilter}
              onChange={handleEpicFilterChange}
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

      {errorMessage === undefined ? (
        <Fragment />
      ) : (
        <ErrorNotice
          title="In Progress failed to load"
          message={errorMessage}
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setReloadTick((previous) => previous + 1)
              }}
            >
              Retry
            </Button>
          }
        />
      )}

      {loading && runs.length === 0 ? (
        <GlassPanel elevated padding="md">
          <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
            LOADING ACTIVE WORKFLOW RUNS…
          </span>
        </GlassPanel>
      ) : (
        <Fragment />
      )}

      {!loading && errorMessage === undefined && runs.length === 0 ? (
        <EmptyState
          title="No active workflow runs"
          description="Clear the epic filter or start an issue workflow to track progress here."
        />
      ) : (
        <Fragment />
      )}

      {renderRunsView(runs, board, viewMode, openRunDetails)}
    </div>
  )
}
