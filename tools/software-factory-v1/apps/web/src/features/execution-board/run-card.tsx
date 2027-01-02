import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ReactElement } from 'react'
import { CadCard, StatusSignal } from '../../design-system/primitives'
import { runStatusSignal } from './run-status-signal'

/** @riviere-role ui-component */
export interface RunCardProps {
  readonly run: ExecutionRunSummary
  /** The short codes of the epics by their slugs, such as "EP-13". */
  readonly epicCodes: ReadonlyMap<string, string>
  readonly onOpenRun: (runId: string) => void
}

function epicCodeOf(
  epicSlug: string | undefined,
  epicCodes: ReadonlyMap<string, string>,
): string | undefined {
  return epicSlug === undefined ? undefined : (epicCodes.get(epicSlug) ?? epicSlug)
}

function placeOf(run: ExecutionRunSummary, epicCodes: ReadonlyMap<string, string>): string {
  return `#${String(run.issueNumber)} · ${epicCodeOf(run.epicSlug, epicCodes) ?? 'no epic'}`
}

/** @riviere-role ui-component */
export function RunCard({ run, epicCodes, onOpenRun }: Readonly<RunCardProps>): ReactElement {
  const signal = runStatusSignal(run)
  return (
    <CadCard
      code={placeOf(run, epicCodes)}
      statusLabel={signal.shortLabel}
      statusTone={signal.tone}
      needsAttention={signal.needsAttention}
      title={run.title ?? run.runId}
      onClick={() => {
        onOpenRun(run.runId)
      }}
    />
  )
}

/** @riviere-role ui-component */
export interface RunRowProps extends RunCardProps {
  /** The heading that the run has on the board. */
  readonly columnLabel: string
}

/** @riviere-role ui-component */
export function RunRow({
  run,
  columnLabel,
  epicCodes,
  onOpenRun,
}: Readonly<RunRowProps>): ReactElement {
  const signal = runStatusSignal(run)
  return (
    <button
      type="button"
      data-testid={`list-run-${String(run.issueNumber)}`}
      onClick={() => {
        onOpenRun(run.runId)
      }}
      className="grid w-full cursor-pointer grid-cols-[104px_160px_1fr] items-baseline gap-3 px-3.5 py-2.5 text-left hover:bg-white/90"
    >
      <span className="truncate font-mono text-[11px] text-[var(--cad-ink-2)]">
        {placeOf(run, epicCodes)}
      </span>
      <StatusSignal
        label={
          run.status === 'running' ? `${columnLabel.toUpperCase()} · ${signal.label}` : signal.label
        }
        tone={signal.tone}
        needsAttention={signal.needsAttention}
      />
      <span className="font-head text-[13.5px] font-bold text-[var(--cad-ink)]">
        {run.title ?? run.runId}
      </span>
    </button>
  )
}
