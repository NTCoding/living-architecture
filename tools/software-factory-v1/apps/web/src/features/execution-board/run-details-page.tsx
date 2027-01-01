import {
  RunId,
  type ExecutionRunSummary,
  type ReviewerVerdict,
  type ReviewerVerdictStatus,
  type RunSettings,
  type StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import type { AllEpicsBoard } from '@software-factory/kanban-boards-published-language'
import { Fragment, useEffect, useState, type ReactElement } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  StatusSignal,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useRunningTimeTick } from '../../runtime/use-running-time-tick'
import { RunNextStep } from './run-next-step'
import { newestRunSettings, runStatusSignal } from './run-status-signal'
import { RunTelemetryTabs } from './run-telemetry-tabs'
import { buildGanttSegments, buildTimeScaleTicks, formatDuration } from './timeline-scale'

const SEGMENT_TONE_CLASSES: Readonly<Record<SignalTone, string>> = {
  neutral: 'bg-[var(--cad-line)] text-[var(--cad-ink-2)]',
  cobalt: 'bg-[var(--cad-blue)] text-white',
  teal: 'bg-[var(--cad-teal-ink)] text-white',
  amber: 'bg-[var(--cad-amber-ink)] text-white',
  crimson: 'bg-[var(--cad-crimson)] text-white',
}

const VERDICT_MARKS: Readonly<Record<ReviewerVerdictStatus, string>> = {
  passed: '✓',
  findings: '!',
  waiting: '…',
  pending: '·',
}

function resolveEpicLabel(board: AllEpicsBoard, epicSlug: string | undefined): string | undefined {
  if (epicSlug === undefined) {
    return undefined
  }
  const cards = [...board.planning, ...board.backlog, ...board.inProgress]
  const card = cards.find((candidate) => candidate.slug === epicSlug)
  return card === undefined ? undefined : `${card.code} · ${card.title}`
}

/** The factory lists only the newest run of an issue, so the address of an earlier run leads to it. */
function newestRunForSameIssue(
  runs: readonly ExecutionRunSummary[],
  runId: string | undefined,
): ExecutionRunSummary | undefined {
  const issueNumber = runId === undefined ? undefined : RunId.parse(runId).issueNumber()
  return runs.find((run) => run.issueNumber === issueNumber)
}

function resolveVerdictTone(verdict: ReviewerVerdict): SignalTone {
  if (verdict.status === 'passed') {
    return 'teal'
  }
  if (verdict.status === 'findings') {
    return 'crimson'
  }
  if (verdict.status === 'waiting') {
    return 'amber'
  }
  return 'neutral'
}

function RunGanttTimeline({
  steps,
  totalDurationSeconds,
  issueNumber,
}: Readonly<{
  readonly steps: readonly StepTiming[]
  readonly totalDurationSeconds: number
  readonly issueNumber: number
}>): ReactElement {
  const ticks = buildTimeScaleTicks(totalDurationSeconds)
  const segments = buildGanttSegments(steps)
  return (
    <div className="space-y-2">
      <div className="flex justify-between font-mono text-[10.5px] text-[var(--cad-ink-2)] uppercase">
        <span>Step Duration Timeline (0 → {formatDuration(totalDurationSeconds)})</span>
        <span>Steps over 20m highlighted in crimson</span>
      </div>
      <div
        aria-hidden="true"
        data-testid={`time-scale-${String(issueNumber)}`}
        className="flex justify-between border-b border-[var(--cad-line-soft)] pb-1 font-mono text-[10.5px] text-[var(--cad-ink-2)]"
      >
        {ticks.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>
      <ul
        aria-label={`Step timeline for issue #${String(issueNumber)}`}
        className="flex h-[32px] w-full list-none gap-[3px] p-0"
      >
        {segments.map((segment) => (
          <li
            key={segment.step.step}
            data-tone={segment.tone}
            aria-label={`${segment.step.label} ${formatDuration(segment.step.durationSeconds)}`}
            title={`${segment.step.label} ${formatDuration(segment.step.durationSeconds)}`}
            style={{ flexGrow: segment.growFactor, flexBasis: 0 }}
            className={`flex min-w-0 items-center overflow-hidden rounded-cad px-2 font-mono text-[10.5px] font-semibold whitespace-nowrap ${SEGMENT_TONE_CLASSES[segment.tone]}`}
          >
            {segment.step.label} {formatDuration(segment.step.durationSeconds)}
          </li>
        ))}
      </ul>
    </div>
  )
}

function RunVerdictsStrip({
  verdicts,
}: Readonly<{ readonly verdicts: readonly ReviewerVerdict[] }>): ReactElement | null {
  if (verdicts.length === 0) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--cad-line-soft)] pt-3">
      <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase">
        Reviewers:
      </span>
      <ul
        aria-label="Automated reviewer verdicts"
        className="flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0"
      >
        {verdicts.map((verdict) => (
          <li key={verdict.reviewer} className="flex items-center gap-1.5">
            <StatusSignal
              label={`${verdict.reviewer.toUpperCase()} ${VERDICT_MARKS[verdict.status]}`}
              tone={resolveVerdictTone(verdict)}
            />
            {verdict.detail === undefined ? (
              <Fragment />
            ) : (
              <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                ({verdict.detail})
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function RunDetailsHeader({
  run,
  epicLabel,
}: Readonly<{
  readonly run: ExecutionRunSummary
  readonly epicLabel: string | undefined
}>): ReactElement {
  return (
    <GlassPanel padding="sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
            <Link
              to="/in-progress"
              className="font-semibold text-[var(--cad-blue-ink)] no-underline hover:underline"
            >
              ← Back to In Progress
            </Link>
            <span>·</span>
            <span className="font-bold text-[var(--cad-blue-ink)]">#{String(run.issueNumber)}</span>
            {run.epicSlug === undefined ? null : (
              <>
                <span>·</span>
                <span>EPIC</span>
                <Link
                  to={`/epics/${encodeURIComponent(run.epicSlug)}`}
                  className="text-[var(--cad-ink-2)] no-underline hover:text-[var(--cad-blue-ink)] hover:underline"
                >
                  {epicLabel ?? run.epicSlug}
                </Link>
              </>
            )}
            <span>·</span>
            <span>TOTAL {formatDuration(run.totalDurationSeconds)}</span>
            {run.prNumber === undefined ? null : (
              <span className="font-semibold text-[var(--cad-ink)]">
                · PR #{String(run.prNumber)}
              </span>
            )}
            {run.settings === undefined ? null : <span>· {run.settings.model}</span>}
          </div>
          <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            {run.title ?? run.runId}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {run.issueUrl === undefined ? null : (
            <a
              href={run.issueUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[10.5px] text-[var(--cad-blue-ink)] no-underline hover:underline"
            >
              Issue ↗
            </a>
          )}
          {run.prUrl === undefined ? null : (
            <a
              href={run.prUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[10.5px] text-[var(--cad-blue-ink)] no-underline hover:underline"
            >
              PR ↗
            </a>
          )}
          <StatusSignal {...runStatusSignal(run)} />
        </div>
      </div>
    </GlassPanel>
  )
}

/** @riviere-role ui-page */
export function RunDetailsPage(): ReactElement {
  const { runId } = useParams<{ runId: string }>()
  const { client, refreshTick, reportFailedRead, markServerOnline } = useFactoryRuntime()
  const navigate = useNavigate()
  const [run, setRun] = useState<ExecutionRunSummary | undefined>(undefined)
  const [settings, setSettings] = useState<RunSettings | undefined>(undefined)
  const [epicLabel, setEpicLabel] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [reloadTick, setReloadTick] = useState(0)
  const runningTimeTick = useRunningTimeTick(run?.status === 'running')

  useEffect(() => {
    const tracker = { cancelled: false }
    setLoading(true)
    void Promise.all([client.listExecutionRuns(), client.getAllEpicsBoard()])
      .then(([runs, board]) => {
        if (tracker.cancelled) {
          return
        }
        const nextRun = runs.find((candidate) => candidate.runId === runId)
        const newerRun = nextRun ?? newestRunForSameIssue(runs, runId)
        if (nextRun === undefined && newerRun !== undefined) {
          void navigate(`/in-progress/${encodeURIComponent(newerRun.runId)}`, { replace: true })
          return
        }
        setRun(nextRun)
        setSettings(newestRunSettings(runs))
        setEpicLabel(resolveEpicLabel(board, nextRun?.epicSlug))
        setErrorMessage(undefined)
        markServerOnline()
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(error instanceof Error ? error.message : 'Unable to load run details.')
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
    reportFailedRead,
    markServerOnline,
    navigate,
    refreshTick,
    reloadTick,
    runId,
    runningTimeTick,
  ])

  if (loading && run === undefined) {
    return (
      <GlassPanel padding="sm">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">LOADING RUN DETAILS…</span>
      </GlassPanel>
    )
  }

  if (errorMessage !== undefined && run === undefined) {
    return (
      <ErrorNotice
        title="Run details failed to load"
        message={errorMessage}
        action={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setErrorMessage(undefined)
              setReloadTick((previous) => previous + 1)
            }}
          >
            Retry
          </Button>
        }
      />
    )
  }

  if (run === undefined) {
    return (
      <div className="space-y-3">
        <GlassPanel padding="sm">
          <Link
            to="/in-progress"
            className="inline-flex font-mono text-[11px] font-semibold text-[var(--cad-blue-ink)] no-underline hover:underline"
          >
            ← Back to In Progress
          </Link>
        </GlassPanel>
        <EmptyState
          title="Run not found"
          description="This workflow run could not be found in the current run log."
        />
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid={`run-details-${String(run.issueNumber)}`}>
      <RunDetailsHeader run={run} epicLabel={epicLabel} />

      {run.anomalySummary === undefined ? null : (
        <div className="rounded-cad border border-[var(--cad-crimson)]/40 bg-[var(--cad-crimson)]/5 px-3 py-2 font-mono text-[11px] text-[var(--cad-crimson-ink)]">
          SLOW STEP · {run.anomalySummary}
        </div>
      )}

      <RunNextStep run={run} settings={settings} />

      <GlassPanel elevated padding="md">
        <div className="space-y-4">
          {run.steps.length === 0 ? (
            <EmptyState
              title={run.status === 'queued' ? 'This run is queued' : 'No step timings recorded'}
              description={
                run.status === 'queued'
                  ? 'The workflow has not started this ticket yet, so there is nothing to time. The steps appear here once it runs.'
                  : 'The run log has a record of this run but no step timings for it.'
              }
            />
          ) : (
            <RunGanttTimeline
              steps={run.steps}
              totalDurationSeconds={run.totalDurationSeconds}
              issueNumber={run.issueNumber}
            />
          )}
          <RunVerdictsStrip verdicts={run.verdicts} />
        </div>
      </GlassPanel>

      <GlassPanel elevated padding="md">
        <RunTelemetryTabs run={run} />
      </GlassPanel>
    </div>
  )
}
