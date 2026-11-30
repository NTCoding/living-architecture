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
  waiting:
    'cursor-pointer border-[var(--cad-crimson)]/45 bg-[var(--cad-crimson)]/8 text-[var(--cad-crimson)] hover:border-[var(--cad-crimson)]/70 hover:bg-[var(--cad-crimson)]/16',
  read: 'cursor-default border-[var(--cad-teal)]/35 bg-[var(--cad-teal)]/8 text-[var(--cad-teal)]',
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
      className={`grid h-[26px] w-[26px] place-items-center rounded-cad border ${STATE_CLASSES[state]}`}
    >
      <RotateCw size={13} aria-hidden="true" />
    </button>
  )
}
