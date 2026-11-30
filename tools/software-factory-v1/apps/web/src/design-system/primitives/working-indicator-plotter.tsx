import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorPlotter(): ReactElement {
  return (
    <svg
      className="h-[32px] w-[84px] shrink-0"
      viewBox="0 0 84 32"
      aria-hidden="true"
      focusable="false"
    >
      <line className="cad-work-plotter-grid" x1={12} y1={2} x2={12} y2={30} />
      <line className="cad-work-plotter-grid" x1={30} y1={2} x2={30} y2={30} />
      <line className="cad-work-plotter-grid" x1={48} y1={2} x2={48} y2={30} />
      <line className="cad-work-plotter-grid" x1={66} y1={2} x2={66} y2={30} />
      <line className="cad-work-plotter-grid" x1={3} y1={8} x2={81} y2={8} />
      <line className="cad-work-plotter-grid" x1={3} y1={16} x2={81} y2={16} />
      <line className="cad-work-plotter-grid" x1={3} y1={24} x2={81} y2={24} />
      <polyline
        className="cad-work-plotter-line"
        points="8,26 24,7 42,22 58,5 76,18"
        pathLength={100}
      />
      <polyline
        className="cad-work-plotter-line cad-work-plotter-trace"
        points="14,17 30,27 48,9 66,23"
        pathLength={100}
      />
    </svg>
  )
}
