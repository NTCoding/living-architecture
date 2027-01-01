import { LoaderCircle } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button } from './button'

/** @riviere-role ui-design-system-primitive */
export type AgentSyncState = 'synced' | 'desynced' | 'notified'

/** @riviere-role ui-design-system-primitive */
export interface AgentSyncControlProps {
  readonly state: AgentSyncState
  readonly onNotify: () => void
}

/**
 * Whether the agent knows what the person wrote in the document. It says nothing while the agent
 * knows everything, because there is nothing to do then.
 * @riviere-role ui-design-system-primitive
 */
export function AgentSyncControl({
  state,
  onNotify,
}: Readonly<AgentSyncControlProps>): ReactElement | null {
  switch (state) {
    case 'desynced':
      return (
        <Button size="sm" title="The agent has not seen your edits yet." onClick={onNotify}>
          Send my edits to the agent
        </Button>
      )
    case 'notified':
      return (
        <span className="inline-flex h-8 items-center gap-1.5 text-body text-[var(--cad-navy-fg)]">
          <LoaderCircle size={16} aria-hidden="true" className="cad-sync-ring-active" />
          The agent is reading your edits
        </span>
      )
    case 'synced':
      return null
  }
}
