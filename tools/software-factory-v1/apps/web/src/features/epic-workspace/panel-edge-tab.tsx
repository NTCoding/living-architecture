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
      className="cad-panel-edge-tab cursor-pointer rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-1.5 py-2.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
    >
      {panelLabel}
    </button>
  )
}
