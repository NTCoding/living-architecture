import type { ReactElement } from 'react'

/** @riviere-role ui-component */
export interface PanelEdgeTabProps {
  readonly panelLabel: string
  readonly onClick: () => void
}

/** @riviere-role ui-component */
export function PanelEdgeTab({ panelLabel, onClick }: Readonly<PanelEdgeTabProps>): ReactElement {
  return (
    <button
      type="button"
      aria-expanded={false}
      onClick={onClick}
      className="cad-panel-edge-tab cad-panel cursor-pointer px-2 py-3.5 text-body font-medium text-[var(--cad-ink)] hover:text-[var(--cad-blue-ink)]"
    >
      {panelLabel}
    </button>
  )
}
