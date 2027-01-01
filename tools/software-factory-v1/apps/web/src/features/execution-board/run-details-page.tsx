import type {
  ExecutionRunSummary,
  GithubChecks,
  GithubChecksStatus,
  ReviewerVerdict,
  ReviewerVerdictStatus,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { Fragment, type ReactElement } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  StatusSignal,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { RunNextStep } from './run-next-step'
import { runStatusSignal } from './run-status-signal'
import { RunTelemetryTabs } from './run-telemetry-tabs'
import { buildGanttSegments, buildTimeScaleTicks, formatDuration } from './timeline-scale'
import { useRunDetails } from './use-run-details'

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

const CHECKS_SIGNALS: Readonly<
  Record<GithubChecksStatus, { readonly mark: string; readonly tone: SignalTone }>
> = {
  waiting: { mark: '…', tone: 'amber' },
  passed: { mark: '✓', tone: 'teal' },
  failed: { mark: '!', tone: 'crimson' },
  'left-out': { mark: '·', tone: 'neutral' },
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
        className="flex w-full list-none gap-[3px] overflow-x-auto p-0"
      >
        {segments.map((segment) => (
          <li
            key={segment.step.step}
            data-tone={segment.tone}
            aria-label={`${segment.step.label} ${formatDuration(segment.step.durationSeconds)}`}
            title={`${segment.step.label} ${formatDuration(segment.step.durationSeconds)}`}
            style={{ flexGrow: segment.growFactor, flexBasis: 0 }}
            className={`flex h-[32px] min-w-fit items-center rounded-cad px-2 font-mono text-[10.5px] font-semibold whitespace-nowrap ${SEGMENT_TONE_CLASSES[segment.tone]}`}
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

function GithubChecksStrip({ checks }: Readonly<{ readonly checks: GithubChecks }>): ReactElement {
  const { mark, tone } = CHECKS_SIGNALS[checks.status]
  return (
    <section
      aria-label="Checks on GitHub"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--cad-line-soft)] pt-3"
    >
      <StatusSignal label={`GITHUB CHECKS ${mark}`} tone={tone} />
      {checks.status === 'left-out' ? (
        <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">(not all passed)</span>
      ) : null}
      {checks.failed.map(({ name, url }) => (
        <a
          key={name}
          href={url}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-[10.5px] text-[var(--cad-blue-ink)] no-underline hover:underline"
        >
          {name} ↗
        </a>
      ))}
    </section>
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
  const { run, settings, epicLabel, loading, errorMessage, retry } = useRunDetails(runId)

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
          <Button type="button" size="sm" variant="secondary" onClick={retry}>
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
          {run.githubChecks === undefined ? null : <GithubChecksStrip checks={run.githubChecks} />}
        </div>
      </GlassPanel>

      <GlassPanel elevated padding="md">
        <RunTelemetryTabs run={run} />
      </GlassPanel>
    </div>
  )
}
