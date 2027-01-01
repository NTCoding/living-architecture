import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorGearTrain(): ReactElement {
  return (
    <svg
      className="h-[32px] w-[56px] shrink-0"
      viewBox="0 0 56 32"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="cad-work-gear-large" cx={17} cy={15} r={10.5} />
      <circle className="cad-work-gear-small" cx={33} cy={23} r={7} />
      <circle className="cad-work-gear-hub" cx={17} cy={15} r={2.6} />
      <circle className="cad-work-gear-hub" cx={33} cy={23} r={2.2} />
    </svg>
  )
}
