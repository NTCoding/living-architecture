import type { ReactElement } from 'react'
import { WorkingIndicatorConveyor } from './working-indicator-conveyor'
import { WorkingIndicatorCube } from './working-indicator-cube'
import { WorkingIndicatorGearTrain } from './working-indicator-gear-train'
import { WorkingIndicatorLathe } from './working-indicator-lathe'
import { WorkingIndicatorMercury } from './working-indicator-mercury'
import { WorkingIndicatorOrbit } from './working-indicator-orbit'
import { WorkingIndicatorPlotter } from './working-indicator-plotter'
import { WorkingIndicatorScan } from './working-indicator-scan'

/** @riviere-role ui-design-system-primitive */
export const WORKING_INDICATOR_VARIANTS = [
  'orbit',
  'lathe',
  'conveyor',
  'mercury',
  'plotter',
  'cube',
  'scan',
  'gear-train',
] as const

/** @riviere-role ui-design-system-primitive */
export type WorkingIndicatorVariant = (typeof WORKING_INDICATOR_VARIANTS)[number]

/** @riviere-role ui-design-system-primitive */
export interface WorkingIndicatorProps {
  readonly label: string
  readonly variant?: WorkingIndicatorVariant
}

function renderFigure(variant: WorkingIndicatorVariant): ReactElement {
  switch (variant) {
    case 'orbit':
      return <WorkingIndicatorOrbit />
    case 'lathe':
      return <WorkingIndicatorLathe />
    case 'conveyor':
      return <WorkingIndicatorConveyor />
    case 'mercury':
      return <WorkingIndicatorMercury />
    case 'plotter':
      return <WorkingIndicatorPlotter />
    case 'cube':
      return <WorkingIndicatorCube />
    case 'scan':
      return <WorkingIndicatorScan />
    case 'gear-train':
      return <WorkingIndicatorGearTrain />
  }
}

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicator({
  label,
  variant = 'orbit',
}: Readonly<WorkingIndicatorProps>): ReactElement {
  return (
    <span className="flex items-center gap-2">
      {renderFigure(variant)}
      <span className="font-mono text-[10.5px] font-semibold tracking-wider whitespace-nowrap text-[var(--cad-blue-ink)] uppercase">
        {label}
      </span>
    </span>
  )
}
