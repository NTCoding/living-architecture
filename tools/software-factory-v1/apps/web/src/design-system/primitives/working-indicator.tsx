import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface WorkingIndicatorProps {
  readonly label: string
}

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicator({ label }: Readonly<WorkingIndicatorProps>): ReactElement {
  return (
    <span className="inline-flex items-center gap-2.5 text-body font-medium text-[var(--cad-ink)]">
      <svg
        className="h-5 w-5 shrink-0"
        viewBox="0 0 36 32"
        aria-hidden="true"
        focusable="false"
        data-testid="working-figure"
      >
        <g className="cad-work-cube-body">
          <path className="cad-work-cube-face" d="M18 3 L30 9.5 L18 16 L6 9.5 Z" />
          <path className="cad-work-cube-face" d="M6 9.5 L18 16 L18 29 L6 22 Z" />
          <path className="cad-work-cube-face" d="M30 9.5 L18 16 L18 29 L30 22 Z" />
        </g>
      </svg>
      {label}
    </span>
  )
}
