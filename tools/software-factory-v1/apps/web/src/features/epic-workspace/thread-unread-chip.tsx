import type { ReactElement } from 'react'
import { StatusSignal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface ThreadUnreadChipProps {
  readonly threadId: string
  readonly unreadCount: number
}

/** @riviere-role ui-component */
export function ThreadUnreadChip({
  threadId,
  unreadCount,
}: Readonly<ThreadUnreadChipProps>): ReactElement | null {
  if (unreadCount === 0) {
    return null
  }
  return (
    <span
      data-testid={`thread-unread-${threadId}`}
      className="flex shrink-0 items-center rounded-cad border border-[var(--cad-blue)] bg-[var(--cad-glass-hi)] px-1 py-px"
    >
      <StatusSignal tone="cobalt" label={`${String(unreadCount)} new`} />
    </span>
  )
}
