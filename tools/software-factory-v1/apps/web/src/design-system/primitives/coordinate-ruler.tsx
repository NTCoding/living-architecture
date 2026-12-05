import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface CoordinateRulerProps {
  readonly rightLabel?: string | undefined
}

const AXIS_TICKS = ['X:000', '020', '040', '060', '080', '100', '120'] as const

/** @riviere-role ui-design-system-primitive */
export function CoordinateRuler({
  rightLabel = 'LIVING CAD · SOFTWARE FACTORY · 1:1',
}: Readonly<CoordinateRulerProps>): ReactElement {
  return (
    <div className="cad-ruler" aria-hidden="true">
      {AXIS_TICKS.map((tick) => (
        <span key={tick}>{tick}</span>
      ))}
      <span>{rightLabel}</span>
    </div>
  )
}
