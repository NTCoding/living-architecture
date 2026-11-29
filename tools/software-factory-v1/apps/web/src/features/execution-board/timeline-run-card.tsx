import type {
  ExecutionRunSummary,
  ReviewerVerdict,
  ReviewerVerdictStatus,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { Fragment, type ReactElement } from 'react'
import { ErrorNotice, GlassPanel, StatusSignal } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { RunTelemetryDrawers } from './telemetry-drawer'
import { buildGanttSegments, buildTimeScaleTicks, formatDuration } from './timeline-scale'

/** @riviere-role ui-component */
export interface TimelineRunCardProps {
  readonly run: ExecutionRunSummary
  readonly focused: boolean
}

const SEGMENT_TONE_CLASSES: Readonly<Record<SignalTone, string>> = {
  neutral: 'bg-[var(--cad-line)] text-[var(--cad-ink-2)]',
  cobalt: 'bg-[var(--cad-blue)] text-white',
  teal: 'bg-[var(--cad-teal)] text-white',
  amber: 'bg-[var(--cad-amber)] text-white',
  crimson: 'bg-[var(--cad-crimson)] text-white',
}

const VERDICT_MARKS: Readonly<Record<ReviewerVerdictStatus, string>> = {
  passed: '✓',
  findings: '!',
  waiting: '…',
  pending: '·',
}

function resolveRunStatusTone(run: ExecutionRunSummary): SignalTone {
  if (run.status === 'suspended' || run.status === 'failed' || run.hasAnomaly) {
    return 'crimson'
  }
  if (run.status === 'completed') {
    return 'teal'
  }
  if (run.status === 'running') {
    return 'cobalt'
  }
  return 'neutral'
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

function RunHeader({ run }: Readonly<{ readonly run: ExecutionRunSummary }>): ReactElement {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 font-[var(--cad-font-mono)] text-[10.5px]">
          <span className="font-bold text-[var(--cad-blue)]">#{String(run.issueNumber)}</span>
          <span className="text-[var(--cad-ink-3)]">·</span>
          <span className="text-[var(--cad-ink-2)]">{run.epicSlug}</span>
          <span className="text-[var(--cad-ink-3)]">·</span>
          <span className="text-[var(--cad-ink-2)]">
            TOTAL {formatDuration(run.totalDurationSeconds)}
          </span>
          {run.prNumber === undefined ? (
            <Fragment />
          ) : (
            <span className="font-semibold text-[var(--cad-ink)]">
              · PR #{String(run.prNumber)}
            </span>
          )}
        </div>
        <h2 className="font-[var(--cad-font-head)] text-[14.5px] font-bold text-[var(--cad-ink)]">
          {run.title}
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {run.issueUrl === undefined ? (
          <Fragment />
        ) : (
          <a
            href={run.issueUrl}
            target="_blank"
            rel="noreferrer"
            className="font-[var(--cad-font-mono)] text-[10.5px] text-[var(--cad-blue)] no-underline hover:underline"
          >
            Issue ↗
          </a>
        )}
        {run.prUrl === undefined ? (
          <Fragment />
        ) : (
          <a
            href={run.prUrl}
            target="_blank"
            rel="noreferrer"
            className="font-[var(--cad-font-mono)] text-[10.5px] text-[var(--cad-blue)] no-underline hover:underline"
          >
            PR ↗
          </a>
        )}
        <StatusSignal label={resolveRunStatusLabel(run)} tone={resolveRunStatusTone(run)} />
      </div>
    </div>
  )
}

function RunGantt({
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
    <div className="space-y-1.5">
      <div className="flex justify-between font-[var(--cad-font-mono)] text-[9.5px] text-[var(--cad-ink-3)] uppercase">
        <span>Pipeline Step Gantt (0 → {formatDuration(totalDurationSeconds)})</span>
        <span>Anomalies &gt; 20m flagged in crimson</span>
      </div>
      <div
        aria-hidden="true"
        data-testid={`time-scale-${String(issueNumber)}`}
        className="flex justify-between border-b border-[var(--cad-line-soft)] pb-1 font-[var(--cad-font-mono)] text-[9.5px] text-[var(--cad-ink-3)]"
      >
        {ticks.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>
      <ul
        aria-label={`Step timeline for issue #${String(issueNumber)}`}
        className="flex h-[30px] w-full list-none gap-[3px] p-0"
      >
        {segments.map((segment) => (
          <li
            key={segment.step.step}
            data-tone={segment.tone}
            aria-label={`${segment.step.label} ${formatDuration(segment.step.durationSeconds)}`}
            style={{ flexGrow: segment.growFactor, flexBasis: 0 }}
            className={`flex min-w-0 items-center overflow-hidden rounded-cad px-1.5 font-[var(--cad-font-mono)] text-[10px] font-semibold whitespace-nowrap ${SEGMENT_TONE_CLASSES[segment.tone]}`}
          >
            {segment.step.label} {formatDuration(segment.step.durationSeconds)}
          </li>
        ))}
      </ul>
    </div>
  )
}

function RunVerdicts({
  verdicts,
}: Readonly<{ readonly verdicts: readonly ReviewerVerdict[] }>): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--cad-line-soft)] pt-2">
      <span className="font-[var(--cad-font-mono)] text-[9.5px] font-semibold text-[var(--cad-ink-3)] uppercase">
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
              <span className="font-[var(--cad-font-mono)] text-[9.5px] text-[var(--cad-ink-3)]">
                ({verdict.detail})
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** @riviere-role ui-component */
export function TimelineRunCard({ run, focused }: Readonly<TimelineRunCardProps>): ReactElement {
  return (
    <div
      className={focused ? 'rounded-cad ring-2 ring-[var(--cad-blue)]' : undefined}
      data-testid={`timeline-run-${String(run.issueNumber)}`}
    >
      <GlassPanel elevated padding="md">
        <div className="space-y-3">
          <RunHeader run={run} />

          {run.anomalySummary === undefined ? (
            <Fragment />
          ) : (
            <div className="rounded-cad border border-[var(--cad-crimson)]/40 bg-[var(--cad-crimson)]/5 px-2.5 py-1.5 font-[var(--cad-font-mono)] text-[10.5px] text-[var(--cad-crimson)]">
              TIMELINE ANOMALY · {run.anomalySummary}
            </div>
          )}

          {run.status === 'suspended' ? (
            <ErrorNotice
              severity="warning"
              title="Suspended workflow — Read-only telemetry view"
              message={`${run.suspendedReason ?? 'Workflow halted.'} Factory v1 execution view is read-only; inspect diagnostics here or resume from your CLI/workflow runtime.`}
            />
          ) : (
            <Fragment />
          )}

          <RunGantt
            steps={run.steps}
            totalDurationSeconds={run.totalDurationSeconds}
            issueNumber={run.issueNumber}
          />

          <RunVerdicts verdicts={run.verdicts} />

          <RunTelemetryDrawers runId={run.runId} />
        </div>
      </GlassPanel>
    </div>
  )
}
