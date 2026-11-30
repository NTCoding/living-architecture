import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorLathe(): ReactElement {
  return (
    <svg
      className="h-[32px] w-[84px] shrink-0"
      viewBox="0 0 84 32"
      aria-hidden="true"
      focusable="false"
    >
      <line className="cad-work-lathe-axis" x1={4} y1={16} x2={80} y2={16} />
      <line className="cad-work-lathe-axis" x1={32} y1={3} x2={32} y2={29} />
      <g className="cad-work-lathe-part">
        <ellipse cx={32} cy={16} rx={12} ry={7} />
      </g>
      <g className="cad-work-lathe-bore">
        <ellipse cx={32} cy={16} rx={5} ry={6} />
      </g>
      <path className="cad-work-lathe-head" d="M70 6 L79 11 L79 21 L70 26 Z" />
      <line className="cad-work-lathe-spark" x1={50} y1={9} x2={57} y2={4} />
      <line className="cad-work-lathe-spark" x1={50} y1={23} x2={57} y2={28} />
    </svg>
  )
}
