import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorOrbit(): ReactElement {
  return (
    <svg
      className="h-[32px] w-[66px] shrink-0"
      viewBox="0 0 66 32"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-18 33 16)">
        <ellipse className="cad-work-orbit-track" cx={33} cy={16} rx={24} ry={10} />
        <circle className="cad-work-orbit-dot" cx={33} cy={16} r={4.2} />
        <circle className="cad-work-orbit-dot" cx={33} cy={16} r={4.2} />
        <circle className="cad-work-orbit-dot" cx={33} cy={16} r={4.2} />
      </g>
    </svg>
  )
}
