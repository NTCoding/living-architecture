import type { ReactElement } from 'react'
import { AgentSyncControl, type AgentSyncState } from '../../design-system/primitives'

/** @riviere-role ui-component */
export type { AgentSyncState }

/** @riviere-role ui-component */
export { AgentSyncControl }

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
