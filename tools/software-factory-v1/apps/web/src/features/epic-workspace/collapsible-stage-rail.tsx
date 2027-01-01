import { useState, type ReactElement } from 'react'
import { EpicStageRail, type EpicStageRailProps } from './epic-stage-rail'
import { PanelEdgeTab } from './panel-edge-tab'

/**
 * The list of stages. It can make room for the document, and a tab then opens it again.
 * @riviere-role ui-component
 */
export function CollapsibleStageRail(
  props: Readonly<Omit<EpicStageRailProps, 'onCollapse'>>,
): ReactElement {
  const [open, setOpen] = useState(true)
  return (
    <div className="sticky top-3 flex-none self-start">
      {open ? (
        <EpicStageRail
          {...props}
          onCollapse={() => {
            setOpen(false)
          }}
        />
      ) : (
        <PanelEdgeTab
          panelLabel="Stages"
          onClick={() => {
            setOpen(true)
          }}
        />
      )}
    </div>
  )
}
