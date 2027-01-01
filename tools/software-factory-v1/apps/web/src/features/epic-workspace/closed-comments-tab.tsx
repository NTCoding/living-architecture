import type { ReactElement } from 'react'
import { counted } from '../../design-system/primitives'
import { PanelEdgeTab } from './panel-edge-tab'

/** @riviere-role ui-component */
export interface ClosedCommentsTabProps {
  readonly openCommentCount: number
  readonly onOpen: () => void
}

/**
 * Takes the place of the comments while they are closed, and opens them again.
 * @riviere-role ui-component
 */
export function ClosedCommentsTab({
  openCommentCount,
  onOpen,
}: Readonly<ClosedCommentsTabProps>): ReactElement {
  return (
    <div className="sticky top-3 flex-none self-start">
      <PanelEdgeTab
        panelLabel={openCommentCount === 0 ? 'Comments' : counted(openCommentCount, 'open comment')}
        onClick={onOpen}
      />
    </div>
  )
}
