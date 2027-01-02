import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorConveyor(): ReactElement {
  return (
    <svg
      className="h-[32px] w-[96px] shrink-0"
      viewBox="0 0 96 32"
      aria-hidden="true"
      focusable="false"
    >
      <line className="cad-work-conveyor-rail" x1={6} y1={22} x2={90} y2={22} />
      <line className="cad-work-conveyor-rail" x1={6} y1={26} x2={90} y2={26} />
      <path className="cad-work-conveyor-lamp" d="M42 0 L54 0 L48 7 Z" />
      <line className="cad-work-conveyor-head" x1={48} y1={6} x2={48} y2={29} />
      <rect className="cad-work-conveyor-part" x={44} y={13} width={8} height={9} />
      <rect className="cad-work-conveyor-part" x={44} y={13} width={8} height={9} />
      <rect className="cad-work-conveyor-part" x={44} y={13} width={8} height={9} />
    </svg>
  )
}
