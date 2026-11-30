import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface WorkingIndicatorProps {
  readonly label: string
}

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicator({ label }: Readonly<WorkingIndicatorProps>): ReactElement {
  return (
    <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-[var(--cad-blue)] uppercase">
      <span className="cad-working-dot" aria-hidden="true" />
      {label}
    </span>
  )
}
