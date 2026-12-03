import type { ReactElement } from 'react'

/** @riviere-role ui-component */
export type AgentSyncState = 'synced' | 'desynced' | 'notified'

/** @riviere-role ui-component */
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

/** @riviere-role ui-component */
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

/** @riviere-role ui-component */
export function SyncLifecycleStrip(): ReactElement {
  return (
    <div
      aria-label="Agent sync states"
      className="cad-read-spec-strip flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase">
          Sync UX lifecycle
        </span>
        <AgentSyncControl state="synced" onNotify={() => undefined} />
        <span aria-hidden="true" className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          →
        </span>
        <AgentSyncControl state="desynced" onNotify={() => undefined} />
        <span aria-hidden="true" className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          →
        </span>
        <AgentSyncControl state="notified" onNotify={() => undefined} />
      </div>
      <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
        Edit any draft or answer below to trigger Desynced, then click Sync to notify
      </span>
    </div>
  )
}
