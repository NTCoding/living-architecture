import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorCube(): ReactElement {
  return (
    <svg
      className="h-[32px] w-[36px] shrink-0"
      viewBox="0 0 36 32"
      aria-hidden="true"
      focusable="false"
    >
      <g className="cad-work-cube-body">
        <path className="cad-work-cube-face" d="M18 3 L30 9.5 L18 16 L6 9.5 Z" />
        <path className="cad-work-cube-face" d="M6 9.5 L18 16 L18 29 L6 22 Z" />
        <path className="cad-work-cube-face" d="M30 9.5 L18 16 L18 29 L30 22 Z" />
      </g>
    </svg>
  )
}
