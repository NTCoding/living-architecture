import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface ProgressBarProps {
  /** What is counted or reached, such as the stage that an epic is in. */
  readonly label: string
  /** The same progress in numbers, such as "Step 3 of 8". */
  readonly count: string
  readonly done: number
  readonly total: number
}

/** @riviere-role ui-design-system-primitive */
export function ProgressBar({
  label,
  count,
  done,
  total,
}: Readonly<ProgressBarProps>): ReactElement {
  const finished = total > 0 && done >= total
  return (
    <span className="block space-y-1.5">
      <span className="flex items-baseline justify-between gap-3 text-small">
        <span className="min-w-0 font-medium text-[var(--cad-ink)]">{label}</span>
        <span className="shrink-0 text-[var(--cad-ink-2)]">{count}</span>
      </span>
      <progress
        aria-label={`${label}, ${count}`}
        value={done}
        max={Math.max(total, 1)}
        className={finished ? 'cad-progress cad-progress-done' : 'cad-progress'}
      />
    </span>
  )
}
