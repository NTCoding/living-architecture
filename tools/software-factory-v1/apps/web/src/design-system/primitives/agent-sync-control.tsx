import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export type AgentSyncState = 'synced' | 'desynced' | 'notified'

/** @riviere-role ui-design-system-primitive */
export interface AgentSyncControlProps {
  readonly state: AgentSyncState
  readonly onNotify: () => void
  readonly dark?: boolean | undefined
}

function SyncGlyph({ state }: Readonly<{ readonly state: AgentSyncState }>): ReactElement {
  if (state === 'desynced') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M3.2 6.8A5.1 5.1 0 0 1 11.4 3.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M12.8 9.2A5.1 5.1 0 0 1 4.6 12.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <rect
          x="6.4"
          y="6.4"
          width="3.2"
          height="3.2"
          transform="rotate(45 8 8)"
          fill="currentColor"
        />
      </svg>
    )
  }

  if (state === 'notified') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <g className="cad-sync-ring-active">
          <path
            d="M2.8 8A5.2 5.2 0 0 1 11.9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M13.2 8A5.2 5.2 0 0 1 4.1 11.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
        <circle cx="8" cy="8" r="2.1" fill="currentColor" />
      </svg>
    )
  }

  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.2" stroke="currentColor" strokeWidth="1.35" strokeOpacity="0.65" />
      <path
        d="M5.6 8.2L7.2 9.8L10.6 6.4"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function syncClassName(state: AgentSyncState, dark: boolean): string {
  if (dark) {
    if (state === 'desynced') {
      return 'cad-sync-pill cad-sync-dark-desynced'
    }
    return state === 'notified'
      ? 'cad-sync-pill cad-sync-dark-notified'
      : 'cad-sync-pill cad-sync-dark-synced'
  }
  if (state === 'desynced') {
    return 'cad-sync-pill cad-sync-desynced'
  }
  return state === 'notified' ? 'cad-sync-pill cad-sync-notified' : 'cad-sync-pill cad-sync-synced'
}

function syncLabel(state: AgentSyncState): string {
  if (state === 'desynced') {
    return 'Desynced · Notify agent'
  }
  return state === 'notified' ? 'Agent notified' : 'Agent synced'
}

function syncTitle(state: AgentSyncState): string {
  if (state === 'desynced') {
    return 'You edited this page. Click to notify the agent to review your changes.'
  }
  return state === 'notified'
    ? 'The agent has been notified and is reviewing your latest edits.'
    : 'The agent has read the latest version of this page.'
}

/** @riviere-role ui-design-system-primitive */
export function AgentSyncControl({
  state,
  onNotify,
  dark = false,
}: Readonly<AgentSyncControlProps>): ReactElement {
  const interactive = state === 'desynced'
  return (
    <button
      type="button"
      data-agent-sync-state={state}
      disabled={!interactive}
      aria-label={syncLabel(state)}
      title={syncTitle(state)}
      onClick={interactive ? onNotify : undefined}
      className={syncClassName(state, dark)}
    >
      <SyncGlyph state={state} />
      <span>{syncLabel(state)}</span>
    </button>
  )
}
