import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ExecutionBoard } from '@software-factory/kanban-boards-published-language'
import { Fragment, useEffect, useState, type ReactElement } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Button,
  CadCard,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  SegmentedControl,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { TimelineRunCard } from './timeline-run-card'

type ExecutionViewMode = 'timelines' | 'board'

function resolveBoardCardTone(run: ExecutionRunSummary): SignalTone {
  if (run.status === 'suspended' || run.hasAnomaly) {
    return 'crimson'
  }
  if (run.status === 'completed') {
    return 'teal'
  }
  return 'cobalt'
}

function resolveBoardCardStatusLabel(run: ExecutionRunSummary): string {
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
  onFocusIssue,
}: Readonly<{
  readonly board: ExecutionBoard | undefined
  readonly onFocusIssue: (issueNumber: number) => void
}>): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
      {(board?.columns ?? []).map((column) => (
        <section
          key={column.column}
          aria-label={column.label}
          className="cad-glass-panel space-y-2.5 p-3"
        >
          <div className="flex items-center justify-between border-b border-[var(--cad-line-soft)] pb-2 font-[var(--cad-font-mono)] text-[11px] font-semibold text-[var(--cad-ink)]">
            <span>{column.label}</span>
            <span className="text-[var(--cad-blue)]">{String(column.runs.length)}</span>
          </div>
          {column.runs.length === 0 ? (
            <div className="rounded-cad border border-dashed border-[var(--cad-line)] p-3 font-[var(--cad-font-mono)] text-[10px] text-[var(--cad-ink-3)]">
              0 runs
            </div>
          ) : (
            <div className="space-y-2">
              {column.runs.map((run) => (
                <CadCard
                  key={run.runId}
                  code={`#${String(run.issueNumber)} · ${run.epicSlug ?? 'no epic yet'}`}
                  statusLabel={resolveBoardCardStatusLabel(run)}
                  statusTone={resolveBoardCardTone(run)}
                  title={run.title ?? run.runId}
                  footerLeft={run.prNumber === undefined ? 'No PR' : `PR #${String(run.prNumber)}`}
                  footerRight="Inspect Timeline →"
                  onClick={() => {
                    onFocusIssue(run.issueNumber)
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
      className="h-[30px] rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2.5 font-[var(--cad-font-mono)] text-[11px] text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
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
  const { client, refreshTick } = useFactoryRuntime()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<ExecutionViewMode>('timelines')
  const [runs, setRuns] = useState<readonly ExecutionRunSummary[]>([])
  const [board, setBoard] = useState<ExecutionBoard | undefined>(undefined)
  const [allEpicSlugs, setAllEpicSlugs] = useState<readonly string[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)

  const epicFilter = searchParams.get('epic') ?? undefined
  const issueParam = searchParams.get('issue')
  const focusedIssueNumber = issueParam === null ? undefined : Number(issueParam)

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
            new Set(
              allRuns.flatMap((run) => (run.epicSlug === undefined ? [] : [run.epicSlug])),
            ),
          ),
        )
        setBoard(loadedBoard)
        setRuns(filteredRuns)
        setErrorMessage(undefined)
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(
            error instanceof Error ? error.message : 'Failed to load execution telemetry.',
          )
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
  }, [client, epicFilter, refreshTick, reloadTick])

  function updateParams(update: (nextParams: URLSearchParams) => void): void {
    const nextParams = new URLSearchParams(searchParams)
    update(nextParams)
    setSearchParams(nextParams)
  }

  function handleEpicFilterChange(nextSlug: string): void {
    updateParams((nextParams) => {
      if (nextSlug === '') {
        nextParams.delete('epic')
        return
      }
      nextParams.set('epic', nextSlug)
    })
  }

  function focusIssueInTimeline(issueNumber: number): void {
    updateParams((nextParams) => {
      nextParams.set('issue', String(issueNumber))
    })
    setViewMode('timelines')
  }

  return (
    <div className="space-y-4">
      <GlassPanel elevated padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-[var(--cad-font-mono)] text-[10px] tracking-widest text-[var(--cad-ink-3)] uppercase">
              VIEW // 03 · MASTRA TELEMETRY
            </div>
            <h1 className="font-[var(--cad-font-head)] text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
              In Progress
            </h1>
            <p className="text-[12.5px] text-[var(--cad-ink-2)]">
              Read-only workflow pipeline timelines, reviewer verdicts, and on-demand Mastra trace
              drawers.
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
                { value: 'timelines', label: 'TIMELINES' },
                { value: 'board', label: 'BOARD' },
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
          title="Telemetry load failed"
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
        <div className="font-[var(--cad-font-mono)] text-[11px] text-[var(--cad-ink-3)]">
          LOADING ACTIVE WORKFLOW RUNS…
        </div>
      ) : (
        <Fragment />
      )}

      {!loading && runs.length === 0 ? (
        <EmptyState
          title="No active workflow runs"
          description="Clear the epic filter or kick off an issue workflow to see Mastra execution telemetry."
        />
      ) : (
        <Fragment />
      )}

      {viewMode === 'timelines' ? (
        <div className="space-y-3">
          {runs.map((run) => (
            <TimelineRunCard
              key={run.runId}
              run={run}
              focused={focusedIssueNumber === run.issueNumber}
            />
          ))}
        </div>
      ) : (
        <ExecutionBoardColumns board={board} onFocusIssue={focusIssueInTimeline} />
      )}
    </div>
  )
}
