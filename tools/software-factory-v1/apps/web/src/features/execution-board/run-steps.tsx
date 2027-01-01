import type {
  ExecutionRunSummary,
  ReviewerVerdict,
  ReviewerVerdictStatus,
} from '@software-factory/execution-telemetry-published-language'
import type { ReactElement } from 'react'
import { EmptyState, Panel, StatusSignal } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { reviewerName } from './agent-names'
import { formatDuration, stepBarsOf } from './timeline-scale'

const BAR_CLASSES: Readonly<Record<SignalTone, string>> = {
  neutral: 'bg-[var(--cad-line)]',
  cobalt: 'bg-[var(--cad-blue)]',
  teal: 'bg-[var(--cad-teal)]',
  amber: 'bg-[var(--cad-amber)]',
  crimson: 'bg-[var(--cad-crimson)]',
}

const VERDICTS: Readonly<
  Record<ReviewerVerdictStatus, { readonly label: string; readonly tone: SignalTone }>
> = {
  passed: { label: 'Approved', tone: 'teal' },
  findings: { label: 'Has comments', tone: 'amber' },
  waiting: { label: 'Reviewing', tone: 'cobalt' },
  pending: { label: 'Not started', tone: 'neutral' },
}

/** @riviere-role ui-component */
export interface RunStepsProps {
  readonly run: ExecutionRunSummary
}

function StepRows({ run }: Readonly<RunStepsProps>): ReactElement {
  return (
    <ol
      aria-label="Steps of the ticket"
      className="m-0 grid list-none grid-cols-[auto_minmax(60px,1fr)_auto_auto] items-center gap-x-5 gap-y-3 p-0"
    >
      {stepBarsOf(run).map((bar) => (
        <li
          key={bar.step.step}
          data-tone={bar.tone}
          className="col-span-full grid min-h-6 grid-cols-subgrid items-center text-body"
        >
          <span className="font-medium text-[var(--cad-ink)]">{bar.step.label}</span>
          <span
            aria-hidden="true"
            className="relative block h-2.5 overflow-hidden rounded-full bg-[var(--cad-neutral-tint)]"
          >
            <span
              className={`absolute inset-y-0 min-w-1 rounded-full ${BAR_CLASSES[bar.tone]}`}
              style={{
                left: `min(${String(bar.startPercent)}%, calc(100% - 4px))`,
                width: `${String(bar.widthPercent)}%`,
              }}
            />
          </span>
          <span className="text-right text-[var(--cad-ink)] tabular-nums">
            {formatDuration(bar.step.durationSeconds)}
          </span>
          <span>
            {bar.note === undefined ? null : <StatusSignal label={bar.note} tone={bar.tone} />}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Reviews({
  verdicts,
}: Readonly<{ readonly verdicts: readonly ReviewerVerdict[] }>): ReactElement {
  return (
    <Panel>
      <h2 className="mb-4 font-head text-heading font-bold text-[var(--cad-ink)]">Reviews</h2>
      <ul aria-label="Reviews of the pull request" className="m-0 list-none space-y-3 p-0">
        {verdicts.map((verdict) => (
          <li
            key={verdict.reviewer}
            className="flex items-center justify-between gap-4 text-body text-[var(--cad-ink)]"
          >
            <span className="font-medium">{reviewerName(verdict.reviewer)}</span>
            <StatusSignal {...VERDICTS[verdict.status]} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/**
 * How long each step took, and what the reviewers said.
 * @riviere-role ui-component
 */
export function RunSteps({ run }: Readonly<RunStepsProps>): ReactElement {
  if (run.steps.length === 0) {
    return (
      <EmptyState
        title={run.status === 'queued' ? 'The agents have not started yet' : 'No steps recorded'}
        description="Every step appears here with its time as soon as it starts."
      />
    )
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-5">
      <div className="col-span-full grid min-[1100px]:col-span-2">
        <Panel>
          <h2 className="mb-4 font-head text-heading font-bold text-[var(--cad-ink)]">Steps</h2>
          <StepRows run={run} />
        </Panel>
      </div>
      {run.verdicts.length === 0 ? null : <Reviews verdicts={run.verdicts} />}
    </div>
  )
}
