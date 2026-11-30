import { RotateCw } from 'lucide-react'
import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export type NotifyAgentState = 'waiting' | 'read'

/** @riviere-role ui-design-system-primitive */
export interface NotifyAgentButtonProps {
  readonly state: NotifyAgentState
  readonly onNotify?: (() => void) | undefined
}

const STATE_CLASSES: Readonly<Record<NotifyAgentState, string>> = {
  waiting: 'cursor-pointer text-[var(--cad-crimson-ink)] hover:text-[var(--cad-ink)]',
  read: 'cursor-default text-[var(--cad-teal-ink)]',
}

const STATE_LABELS: Readonly<Record<NotifyAgentState, string>> = {
  waiting: 'Notify the agent',
  read: 'The agent has read this page',
}

const STATE_TITLES: Readonly<Record<NotifyAgentState, string>> = {
  waiting: 'Your edit has not been sent. Notify the agent.',
  read: 'The agent has read this page.',
}

/** @riviere-role ui-design-system-primitive */
export function NotifyAgentButton({
  state,
  onNotify,
}: Readonly<NotifyAgentButtonProps>): ReactElement {
  return (
    <button
      type="button"
      aria-label={STATE_LABELS[state]}
      title={STATE_TITLES[state]}
      disabled={state === 'read'}
      onClick={onNotify}
      className={`-m-1 border-0 bg-transparent p-1 leading-none ${STATE_CLASSES[state]}`}
    >
      <RotateCw size={14} aria-hidden="true" />
    </button>
  )
}
