import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export function WorkingIndicatorScan(): ReactElement {
  return (
    <span className="cad-work-scan block grow" aria-hidden="true">
      <span className="cad-work-scan-head block" />
    </span>
  )
}
