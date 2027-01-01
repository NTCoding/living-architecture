import type { ReactElement } from 'react'
import { Panel } from './panel'
import { WorkingIndicator } from './working-indicator'

/** @riviere-role ui-design-system-primitive */
export interface LoadingStateProps {
  readonly label: string
}

/** @riviere-role ui-design-system-primitive */
export function LoadingState({ label }: Readonly<LoadingStateProps>): ReactElement {
  return (
    <Panel>
      <div className="flex justify-center py-10">
        <WorkingIndicator label={label} />
      </div>
    </Panel>
  )
}
